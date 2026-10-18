import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { allModels, FacultyProfile, Vacancy, SiteSetting } from '@/models';
import { facultyDraftSchema, vacancyDraftSchema } from '@/lib/content/directory';
import { createDirectory, updateDirectory, archiveDirectory } from '@/services/directory-editor';
import { approvedFaculty, facultyHub, careersHub, getVacancy } from '@/repositories/directory';
import { getPublicAbout } from '@/repositories/about';
import { getPublicSite } from '@/repositories/public-site';
import { directoryQuerySchema } from '@/lib/content/directory';
import { publicSitemap as buildPublicSitemap } from '@/repositories/sitemap';
const publicSitemap = (url?: string) =>
  buildPublicSitemap(url, { environment: 'production', enabled: true });
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_directory_test_${Date.now()}`;
const actor = { _id: new Types.ObjectId(), role: 'Admin' },
  past = new Date(Date.now() - 60000).toISOString(),
  future = new Date(Date.now() + 86400000).toISOString();
const faculty = facultyDraftSchema.parse({
  title: 'Synthetic Lecturer',
  slug: 'synthetic-lecturer',
  position: 'Synthetic lecturer',
  department: 'Synthetic Science',
  specialty: 'Synthetic Physics',
  qualifications: ['Synthetic qualification'],
  leadershipGroup: 'board',
  homeIntroduction: true,
  currentAppointmentVerified: true,
  consentApproved: true,
  verifiedUntil: future,
  sourceReference: 'PRIVATE synthetic approval',
  developmentOnly: false,
  publishedAt: past,
});
const job = vacancyDraftSchema.parse({
  title: 'Synthetic Science Role',
  slug: 'synthetic-role',
  category: 'academic',
  employmentType: 'contract',
  location: 'Synthetic Campus',
  summary: 'Synthetic role for local acceptance only.',
  description: 'Synthetic responsibilities; not a real vacancy.',
  closesAt: future,
  recruitmentStatus: 'open',
  developmentOnly: false,
  sourceReference: 'PRIVATE synthetic job approval',
  publishedAt: past,
});
describe('Approved current profiles and active vacancies', () => {
  beforeAll(async () => {
    await connectDb();
    for (const model of Object.values(allModels)) await model.createIndexes();
  });
  afterAll(async () => {
    await (await connectDb()).disconnect();
  });
  it('requires management, current appointment, consent, complete department and available portrait approval', async () => {
    const draft = await createDirectory('faculty', faculty);
    expect(await approvedFaculty()).toEqual([]);
    const mutation = {
      version: draft.version,
      action: 'publish' as const,
      confirmAccuracy: true,
      content: faculty,
    };
    await expect(
      updateDirectory('faculty', draft.id, mutation, { ...actor, role: 'Editor' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    for (const patch of [
      { currentAppointmentVerified: false },
      { consentApproved: false },
      { department: '' },
      { verifiedUntil: past },
      { assetId: 'a'.repeat(24), portraitApprovalConfirmed: true },
    ])
      await expect(
        updateDirectory(
          'faculty',
          draft.id,
          { ...mutation, content: { ...faculty, ...patch } },
          actor,
        ),
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await updateDirectory('faculty', draft.id, mutation, actor);
    await FacultyProfile.collection.updateOne(
      { _id: new Types.ObjectId(draft.id) },
      { $set: { email: 'private@example.test', privateContact: 'PRIVATE phone' } },
    );
    const profile = (await approvedFaculty())[0];
    expect(profile.title).toBe(faculty.title);
    for (const key of [
      'email',
      'privateContact',
      'sourceReference',
      'approvedBy',
      'assetId',
      'verifiedUntil',
    ])
      expect(profile).not.toHaveProperty(key);
    expect((await getPublicAbout()).profiles).toHaveLength(1);
    expect((await getPublicSite()).people).toHaveLength(1);
  });
  it('filters verified subjects literally and withholds expired/revoked people across all public surfaces', async () => {
    expect(
      (
        await facultyHub(
          directoryQuerySchema.parse({ q: 'Physics', department: faculty.department }),
        )
      ).total,
    ).toBe(1);
    expect((await facultyHub(directoryQuerySchema.parse({ q: '.*' }))).total).toBe(0);
    await FacultyProfile.updateOne(
      { slug: faculty.slug },
      { $set: { verifiedUntil: new Date(0) } },
    );
    expect(await approvedFaculty()).toEqual([]);
    expect((await getPublicAbout()).profiles).toEqual([]);
    expect((await getPublicSite()).people).toEqual([]);
    await FacultyProfile.updateOne(
      { slug: faculty.slug },
      { $set: { verifiedUntil: new Date(future), consentApproved: false } },
    );
    expect(await approvedFaculty()).toEqual([]);
    await FacultyProfile.collection.updateOne(
      { slug: faculty.slug },
      {
        $set: { consentApproved: true, qualifications: ['<script>malformed legacy data</script>'] },
      },
    );
    expect(await approvedFaculty()).toEqual([]);
  });
  it('approves only complete jobs and hides drafts/future/closed/expired roles from list and detail', async () => {
    const draft = await createDirectory('vacancies', job);
    expect(await getVacancy(job.slug)).toBeNull();
    const mutation = {
      version: draft.version,
      action: 'publish' as const,
      confirmAccuracy: true,
      content: job,
    };
    await expect(
      updateDirectory('vacancies', draft.id, mutation, { ...actor, role: 'Editor' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    for (const patch of [
      { location: '' },
      { employmentType: null },
      { category: null },
      { closesAt: past },
      { description: '' },
    ])
      await expect(
        updateDirectory(
          'vacancies',
          draft.id,
          { ...mutation, content: { ...job, ...patch } },
          actor,
        ),
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    const published = await updateDirectory('vacancies', draft.id, mutation, actor);
    await SiteSetting.create({
      key: 'organization',
      value: { name: 'The Scott Science College', url: 'https://example.test' },
      needsVerification: false,
      approvedAt: new Date(),
      approvedBy: actor._id,
    });
    expect((await publicSitemap('https://example.test')).map((v) => v.url)).toContain(
      `https://example.test/careers/${job.slug}`,
    );
    expect((await getVacancy(job.slug))?.location).toBe(job.location);
    expect(JSON.stringify(await getVacancy(job.slug))).not.toContain('PRIVATE');
    await expect(updateDirectory('vacancies', draft.id, mutation, actor)).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    await Vacancy.updateOne({ slug: job.slug }, { $set: { recruitmentStatus: 'closed' } });
    expect(await getVacancy(job.slug)).toBeNull();
    expect((await publicSitemap('https://example.test')).map((v) => v.url)).not.toContain(
      `https://example.test/careers/${job.slug}`,
    );
    await Vacancy.updateOne(
      { slug: job.slug },
      { $set: { recruitmentStatus: 'open', closesAt: new Date(0) } },
    );
    expect(await getVacancy(job.slug)).toBeNull();
    await Vacancy.updateOne(
      { slug: job.slug },
      { $set: { closesAt: new Date(future), publishedAt: new Date(future) } },
    );
    expect(await getVacancy(job.slug)).toBeNull();
    await Vacancy.updateOne({ slug: job.slug }, { $set: { publishedAt: new Date(past) } });
    const archived = await archiveDirectory('vacancies', draft.id, published.version);
    expect(archived.state).toBe('archived');
    expect(await Vacancy.countDocuments()).toBe(1);
    expect((await careersHub(directoryQuerySchema.parse({}))).total).toBe(0);
  });
  it('paginates leadership before alphabetically earlier staff', async () => {
    for (const [title, slug, leadershipGroup] of [
      ['A Teacher', 'sort-teacher', null],
      ['Z Director', 'sort-director', 'board'],
      ['B Administrator', 'sort-administrator', 'administration'],
      ['C Coordinator', 'sort-coordinator', 'coordination'],
    ] as const) {
      const content = { ...faculty, title, slug, leadershipGroup };
      const draft = await createDirectory('faculty', content);
      await updateDirectory(
        'faculty',
        draft.id,
        {
          version: draft.version,
          action: 'publish',
          confirmAccuracy: true,
          content,
        },
        actor,
      );
    }
    const first = await facultyHub(directoryQuerySchema.parse({ limit: 2 }));
    const second = await facultyHub(directoryQuerySchema.parse({ limit: 2, page: 2 }));
    expect(first.items.map((p) => p.title)).toEqual(['Z Director', 'B Administrator']);
    expect(second.items.map((p) => p.title)).toEqual(['C Coordinator', 'A Teacher']);
    expect(first.pages).toBe(2);
  });
  it('ordinary edits withdraw approval and concurrent versions cannot silently overwrite', async () => {
    const draft = await createDirectory('vacancies', {
      ...job,
      title: 'Synthetic second',
      slug: 'synthetic-second',
    });
    const approved = await updateDirectory(
      'vacancies',
      draft.id,
      { version: draft.version, action: 'publish', confirmAccuracy: true, content: draft.content },
      actor,
    );
    const outcomes = await Promise.allSettled(
      ['First', 'Second'].map((s) =>
        updateDirectory(
          'vacancies',
          draft.id,
          {
            version: approved.version,
            action: 'save-draft',
            confirmAccuracy: false,
            content: { ...job, title: `Synthetic ${s}`, slug: 'synthetic-second' },
          },
          actor,
        ),
      ),
    );
    expect(outcomes.filter((v) => v.status === 'fulfilled')).toHaveLength(1);
    expect(await getVacancy('synthetic-second')).toBeNull();
    expect(await getVacancy('not-real')).toBeNull();
  });
});
