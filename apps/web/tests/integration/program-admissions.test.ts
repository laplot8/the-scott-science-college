import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { allModels, SiteSetting, AdmissionApplication, Program } from '@/models';
import { admissionsContentSchema } from '@/lib/content/admissions';
import { programDraftSchema } from '@/lib/content/programs';
import { editorAdmissionsDto, updateAdmissions } from '@/services/admissions-editor';
import { createProgram, updateProgram } from '@/services/program-editor';
import { getAdmissions } from '@/repositories/admissions';
import { getApprovedProgram } from '@/repositories/programs';
import { submit } from '@/services/submissions';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_admissions_test_${Date.now()}`;
const actor = { _id: new Types.ObjectId(), role: 'Admin' },
  future = new Date(Date.now() + 86400000).toISOString();
const content = admissionsContentSchema.parse({
  status: 'open',
  verifiedUntil: future,
  sourceReferences: ['Synthetic management approval — private'],
  introduction: 'Synthetic approved admissions introduction.',
  documents: ['Synthetic requirement'],
  faqs: [{ question: 'Synthetic question?', answer: 'Synthetic answer.' }],
});
describe('Program details and versioned admissions approval', () => {
  beforeAll(async () => {
    await connectDb();
    for (const model of Object.values(allModels)) await model.createIndexes();
  });
  afterAll(async () => {
    await (await connectDb()).disconnect();
  });
  it('requires a live approval identity, evidence and future expiry', async () => {
    expect((await getAdmissions()).status).toBe('unknown');
    await expect(
      updateAdmissions(
        { version: 0, action: 'publish', confirmAccuracy: true, content },
        { ...actor, role: 'Editor' },
      ),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      updateAdmissions({ version: 0, action: 'publish', confirmAccuracy: false, content }, actor),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await expect(
      updateAdmissions(
        {
          version: 0,
          action: 'publish',
          confirmAccuracy: true,
          content: { ...content, sourceReferences: [] },
        },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await updateAdmissions(
      { version: 0, action: 'publish', confirmAccuracy: true, content },
      actor,
    );
    const publicData = await getAdmissions();
    expect(publicData.status).toBe('open');
    expect(publicData.content?.introduction).toContain('Synthetic approved');
    expect(JSON.stringify(publicData)).not.toContain('Synthetic management approval');
    expect(publicData.content).not.toHaveProperty('sourceReferences');
  });
  it('ordinary edits withdraw approval and concurrent writes do not silently win', async () => {
    const initial = await editorAdmissionsDto();
    const results = await Promise.allSettled([
      updateAdmissions(
        {
          version: initial.version,
          action: 'save-draft',
          confirmAccuracy: false,
          content: { ...content, status: 'closed' },
        },
        actor,
      ),
      updateAdmissions(
        { version: initial.version, action: 'save-draft', confirmAccuracy: false, content },
        actor,
      ),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected')).toMatchObject({
      reason: { code: 'CONFLICT' },
    });
    expect(await getAdmissions()).toMatchObject({ status: 'unknown', content: null });
    expect(await SiteSetting.countDocuments({ key: 'admissions' })).toBe(1);
    const latest = await editorAdmissionsDto();
    await updateAdmissions(
      {
        ...latest,
        action: 'publish',
        confirmAccuracy: true,
        content: { ...content, status: 'closed' },
      },
      actor,
    );
    expect((await getAdmissions()).status).toBe('closed');
  });
  it('expires every admissions claim and fails closed for malformed or incomplete settings', async () => {
    const latest = await editorAdmissionsDto();
    await updateAdmissions({ ...latest, action: 'publish', confirmAccuracy: true, content }, actor);
    await SiteSetting.updateOne(
      { key: 'admissions' },
      { $set: { 'value.verifiedUntil': new Date(0).toISOString() } },
    );
    expect(await getAdmissions()).toMatchObject({ status: 'unknown', content: null });
    await SiteSetting.updateOne(
      { key: 'admissions' },
      { $set: { value: { ...content, sourceReferences: [] } } },
    );
    expect((await getAdmissions()).content).toBeNull();
    await SiteSetting.updateOne(
      { key: 'admissions' },
      { $set: { value: content }, $unset: { approvedBy: 1 } },
    );
    expect((await getAdmissions()).content).toBeNull();
  });
  it('publishes the full approved detail contract, reflects reapproval and protects future/draft records', async () => {
    const draft = await createProgram(
      programDraftSchema.parse({
        title: 'Synthetic detailed program',
        slug: 'synthetic-detail',
        category: 'intermediate',
        publishedAt: new Date(Date.now() - 60000).toISOString(),
        sourceReference: 'Private synthetic program approval',
        developmentOnly: false,
        structure: 'Synthetic structure',
        studyGoals: ['Synthetic goal'],
        facilities: ['Synthetic facility'],
        pathways: ['Synthetic general pathway'],
        accreditation: 'Synthetic accreditation, not a college claim',
        faqs: [{ question: 'Synthetic FAQ?', answer: 'Synthetic answer.' }],
      }),
    );
    expect(await getApprovedProgram(draft.slug)).toBeNull();
    const published = await updateProgram(
      draft.id,
      { ...draft, action: 'publish', confirmAccuracy: true },
      actor,
    );
    expect(await getApprovedProgram(draft.slug)).toMatchObject({
      structure: 'Synthetic structure',
      studyGoals: ['Synthetic goal'],
      faqs: [{ question: 'Synthetic FAQ?' }],
    });
    expect(JSON.stringify(await getApprovedProgram(draft.slug))).not.toContain(
      'Private synthetic program approval',
    );
    const editing = await updateProgram(
      draft.id,
      {
        ...published,
        structure: 'Changed structure',
        action: 'save-draft',
        confirmAccuracy: false,
      },
      actor,
    );
    expect(await getApprovedProgram(draft.slug)).toBeNull();
    await updateProgram(draft.id, { ...editing, action: 'publish', confirmAccuracy: true }, actor);
    expect((await getApprovedProgram(draft.slug))?.structure).toBe('Changed structure');
    await Program.updateOne(
      { _id: draft.id },
      { $set: { publishedAt: new Date(Date.now() + 86400000) } },
    );
    expect(await getApprovedProgram(draft.slug)).toBeNull();
  });
  it('keeps the partial admission endpoint disabled even when CMS intake is approved open', async () => {
    const latest = await editorAdmissionsDto();
    await updateAdmissions({ ...latest, action: 'publish', confirmAccuracy: true, content }, actor);
    await expect(
      submit(
        'admission',
        {
          name: 'Synthetic applicant',
          email: 'admissions-phase12@example.test',
          consent: true,
          programId: 'a'.repeat(24),
        },
        randomUUID(),
        randomUUID(),
      ),
    ).rejects.toMatchObject({ code: 'ADMISSIONS_CLOSED' });
    expect(await AdmissionApplication.countDocuments()).toBe(0);
  });
});
