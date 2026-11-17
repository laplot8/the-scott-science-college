import { test, expect, type Page, type APIRequestContext } from '@playwright/test';
import mongoose from 'mongoose';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { hashPassword } from '../../src/lib/auth/crypto';
import { facultyDraftSchema, vacancyDraftSchema } from '../../src/lib/content/directory';
import { karachiInput } from '../../src/lib/content/news';
import { localImageFixture } from '../fixtures/media';
import type { EditorDirectory } from '../../src/services/directory-editor';
const require = createRequire(import.meta.url),
  output = resolve(
    process.env.SCOTT_DIRECTORY_EVIDENCE_DIR ?? '../../docs/evidence/phase-17/directory-regression',
  ),
  origin = { Origin: 'http://localhost:3800' },
  password = 'Synthetic-directory-test-password-only',
  email = 'directory-admin@example.test',
  past = new Date(Date.now() - 60000).toISOString(),
  future = new Date(Date.now() + 86400000).toISOString();
let db: mongoose.Connection,
  adminId: mongoose.Types.ObjectId,
  editorId: mongoose.Types.ObjectId,
  assetId: string,
  facultyRecord: EditorDirectory,
  jobRecord: EditorDirectory;
async function login(request: APIRequestContext, editor = false) {
  expect(
    (
      await request.post('/api/auth/login', {
        headers: origin,
        data: { email: editor ? 'directory-editor@example.test' : email, password },
      })
    ).status(),
  ).toBe(200);
}
async function create(request: APIRequestContext, kind: 'faculty' | 'vacancies', content: unknown) {
  const response = await request.post(`/api/editor/directory/${kind}`, {
    headers: origin,
    data: content,
  });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()).data as EditorDirectory;
}
async function publish(
  request: APIRequestContext,
  record: EditorDirectory,
  patch: Record<string, unknown> = {},
) {
  const response = await request.patch(`/api/editor/directory/${record.kind}/${record.id}`, {
    headers: origin,
    data: {
      version: record.version,
      action: 'publish',
      confirmAccuracy: true,
      content: { ...record.content, ...patch },
    },
  });
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()).data as EditorDirectory;
}
async function shot(page: Page, name: string) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  for (const image of await page.locator('main img').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        image.evaluate(
          (node) => node instanceof HTMLImageElement && node.complete && node.naturalWidth > 0,
        ),
      )
      .toBe(true);
  }
  await page.screenshot({ path: `${output}/${name}.png`, fullPage: true, caret: 'initial' });
}
async function axe(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => {
    document.getAnimations?.().forEach((a) => {
      try {
        a.finish();
      } catch {
        // Infinite animations cannot be finished.
      }
    });
  });
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const violations = await page.evaluate(
    async () =>
      (
        await window.axe.run(document.querySelector('main')!, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
        })
      ).violations,
  );
  expect(violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
}
async function responsive(page: Page, name: string) {
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await shot(page, `${name}-${width}`);
  }
}
test.describe.serial('Faculty and Careers public/editorial workflows', () => {
  test.beforeAll(async () => {
    await mkdir(output, { recursive: true });
    expect(process.env.SCOTT_DIRECTORY_TEST_URI).toMatch(/\/scott_directory_e2e_/);
    db = await mongoose.createConnection(process.env.SCOTT_DIRECTORY_TEST_URI!).asPromise();
    adminId = new mongoose.Types.ObjectId();
    editorId = new mongoose.Types.ObjectId();
    const passwordHash = await hashPassword(password);
    await db.collection('editorialusers').insertMany([
      {
        _id: adminId,
        email,
        displayName: 'Synthetic directory administrator',
        role: 'Admin',
        passwordHash,
        enabled: true,
      },
      {
        _id: editorId,
        email: 'directory-editor@example.test',
        displayName: 'Synthetic directory editor',
        role: 'Editor',
        passwordHash,
        enabled: true,
      },
    ]);
    const image = await localImageFixture(43, 720, 900);
    assetId = String(
      (
        await db.collection('assetrecords').insertOne({
          sourceUrl: 'https://example.test/synthetic-geometry.png',
          filename: image.filename,
          sha256: image.sha256,
          width: 720,
          height: 900,
          mediaKind: 'image',
          mimeType: 'image/png',
          alt: 'Synthetic geometric portrait test fixture',
          rightsStatus: 'approved',
          consentRequired: true,
          consentApproved: true,
          approvedBy: adminId,
        })
      ).insertedId,
    );
    await mkdir(resolve('../../.local'), { recursive: true, mode: 0o700 });
    await writeFile(
      resolve('../../.local/directory-preview-context.json'),
      JSON.stringify({
        uri: process.env.SCOTT_DIRECTORY_TEST_URI,
        adminId: String(adminId),
        assetId,
      }),
      { mode: 0o600 },
    );
  });
  test.afterAll(async () => {
    if (db) {
      await db
        .collection('editorialusers')
        .updateMany({ _id: { $in: [adminId, editorId] } }, { $set: { enabled: false } });
      await db.close();
    }
  });
  test('truthful empty pages, working contact links, responsive layout and anonymous protection', async ({
    page,
    request,
  }) => {
    for (const [path, title, name] of [
      ['/faculty', 'Faculty profiles are being confirmed', 'faculty-empty'],
      ['/careers', 'No current openings', 'careers-empty'],
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
      await expect(page.locator('.directory-filters')).toHaveCount(0);
      await responsive(page, name);
      await axe(page);
    }
    await page.getByRole('link', { name: 'Ask a recruitment question' }).click();
    await expect(page).toHaveURL(/\/contact\?category=general#inquiry$/);
    await expect(page.getByLabel('Inquiry category')).toHaveValue('general');
    expect((await request.get('/api/editor/directory/faculty')).status()).toBe(401);
    expect((await request.get('/api/faculty?q[$ne]=x')).status()).toBe(422);
    expect((await request.get('/api/careers?category=fake')).status()).toBe(422);
    expect((await request.get('/careers/nonexistent')).status()).toBe(404);
  });
  test('only current consented profiles appear with functional filters and safe Person data', async ({
    page,
    request,
  }) => {
    await login(request);
    facultyRecord = await create(
      request,
      'faculty',
      facultyDraftSchema.parse({
        title: 'Synthetic Science Lecturer',
        slug: 'synthetic-science-lecturer',
        position: 'Synthetic lecturer',
        department: 'Synthetic Sciences',
        specialty: 'Synthetic Physics',
        qualifications: ['Synthetic qualification'],
        assetId,
        portraitApprovalConfirmed: true,
        sourceReference: 'PRIVATE synthetic management verification',
        developmentOnly: false,
        publishedAt: past,
        currentAppointmentVerified: true,
        consentApproved: true,
        verifiedUntil: future,
      }),
    );
    await page.goto('/faculty');
    await expect(page.locator('main')).not.toContainText('Synthetic Science Lecturer');
    facultyRecord = await publish(request, facultyRecord);
    const leader = await create(
      request,
      'faculty',
      facultyDraftSchema.parse({
        title: 'Synthetic Academic Lead',
        slug: 'synthetic-academic-lead',
        position: 'Synthetic academic lead',
        department: 'Synthetic Leadership',
        leadershipGroup: 'coordination',
        currentAppointmentVerified: true,
        consentApproved: true,
        verifiedUntil: future,
        sourceReference: 'PRIVATE synthetic leadership approval',
        developmentOnly: false,
        publishedAt: past,
      }),
    );
    await publish(request, leader);
    const hidden = await create(
      request,
      'faculty',
      facultyDraftSchema.parse({ title: 'PRIVATE draft person', slug: 'private-person' }),
    );
    expect(hidden.state).toBe('draft');
    await db
      .collection('facultyprofiles')
      .updateOne(
        { _id: new mongoose.Types.ObjectId(facultyRecord.id) },
        { $set: { email: 'private-profile@example.test', privateContact: 'PRIVATE phone' } },
      );
    await page.goto('/faculty');
    await expect(
      page.getByRole('heading', { name: 'Synthetic Science Lecturer', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Synthetic Academic Lead', exact: true }),
    ).toBeVisible();
    await expect(page.locator('main')).not.toContainText('PRIVATE');
    await responsive(page, 'faculty-published');
    await axe(page);
    const html = await (await request.get('/faculty')).text();
    expect(html).toContain('"@type":"Person"');
    expect(html).not.toContain('private-profile@example.test');
    expect((await request.get('/faculty/private-person')).status()).toBe(404);
    await page.getByLabel('Team or department').selectOption('Synthetic Sciences');

    await expect(page).toHaveURL(/department=Synthetic\+Sciences/);
    await expect(
      page.getByRole('heading', { name: 'Synthetic Academic Lead', exact: true }),
    ).toHaveCount(0);
    await shot(page, 'faculty-filtered');
    await page.getByLabel('Find a name or subject').fill('unmatched');

    await expect(page.getByRole('heading', { name: 'No matching profiles' })).toBeVisible();
    await page.getByRole('link', { name: 'Clear filters', exact: true }).first().click();
    await expect(page).toHaveURL(/\/faculty$/);
    await page.goto('/faculty?limit=1');
    await page
      .getByRole('navigation', { name: 'Pagination' })
      .getByRole('link', { name: 'Next', exact: true })
      .click();
    await expect(page).toHaveURL(/page=2/);
    await expect(
      page.getByRole('heading', { name: 'Synthetic Science Lecturer', exact: true }),
    ).toBeVisible();
    await page.goto('/faculty');
    await db
      .collection('assetrecords')
      .updateOne(
        { _id: new mongoose.Types.ObjectId(assetId) },
        { $set: { rightsStatus: 'pending' } },
      );
    await page.reload();
    await expect(page.locator(`img[alt="Synthetic Science Lecturer"]`)).toHaveCount(0);
    await expect(page.getByText('Portrait awaiting approval', { exact: true })).toHaveCount(0);
    await db
      .collection('assetrecords')
      .updateOne(
        { _id: new mongoose.Types.ObjectId(assetId) },
        { $set: { rightsStatus: 'approved' } },
      );
    await db
      .collection('facultyprofiles')
      .updateOne(
        { _id: new mongoose.Types.ObjectId(facultyRecord.id) },
        { $set: { verifiedUntil: new Date(0) } },
      );
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Synthetic Science Lecturer', exact: true }),
    ).toHaveCount(0);
    await db
      .collection('facultyprofiles')
      .updateOne(
        { _id: new mongoose.Types.ObjectId(facultyRecord.id) },
        { $set: { verifiedUntil: new Date(future) } },
      );
  });
  test('faculty CMS creates, approves, withdraws on edit and archives without erasing', async ({
    page,
    request,
  }) => {
    await login(page.request);
    await page.goto('/studio/directory/faculty/new');
    await expect(page.getByLabel('Verified full name')).toBeEnabled();
    await page.getByLabel('Verified full name').fill('Synthetic Studio Teacher');
    await page.getByLabel('URL slug').fill('synthetic-studio-teacher');
    await page.getByLabel('Verified designation').fill('Synthetic teacher');
    await page.getByLabel('Verified department or discipline').fill('Synthetic Arts');
    await page
      .getByLabel('Verified qualifications (one per line; optional)')
      .fill('Synthetic credential');
    await page.getByLabel('Current appointment verification expires').fill(karachiInput(future));
    await page.getByLabel('Publication date and time').fill(karachiInput(past));
    await page
      .getByLabel('Management verification / source reference (private)')
      .fill('PRIVATE synthetic studio approval');
    await page.getByLabel('Management confirms this current appointment').check();
    await page.getByLabel('Permission to publish this public profile is approved').check();
    await page.getByLabel('Development/test record (cannot publish)').uncheck();
    await page.getByRole('button', { name: 'Save profile draft' }).click();
    await expect(page.locator('.editor-workspace').getByRole('status')).toContainText(
      'Draft saved',
    );
    await page.getByRole('link', { name: 'Open saved record' }).click();
    await expect(page).toHaveURL(/\/studio\/directory\/faculty\/[a-f0-9]{24}$/);
    const id = page.url().split('/').at(-1)!;
    await page.getByRole('button', { name: 'Send for review', exact: true }).click();
    await expect(page.locator('.editor-workspace').getByRole('status')).toContainText(
      'Sent for review',
    );
    await page.getByRole('checkbox', { name: /I confirm management verification/ }).check();
    await page.getByRole('button', { name: 'Approve profile publication' }).click();
    await expect(page.locator('.editor-workspace').getByRole('status')).toContainText(
      'Publication approved',
    );
    await shot(page, 'faculty-studio-published');
    await page.getByLabel('Verified specialty (optional)').fill('Synthetic writing support');
    await page.getByRole('button', { name: 'Save profile draft' }).click();
    await expect(page.locator('.editor-workspace').getByRole('status')).toContainText(
      'Draft saved',
    );
    expect((await (await request.get('/api/faculty?q=Studio')).json()).data.total).toBe(0);
    const saved = await db
      .collection('facultyprofiles')
      .findOne({ _id: new mongoose.Types.ObjectId(id) });
    expect(saved?.specialty).toBe('Synthetic writing support');
    await page.getByRole('button', { name: 'Unpublish', exact: true }).click();
    await expect(page.locator('.editor-workspace').getByRole('status')).toContainText(
      'unpublished',
    );
    await page.getByLabel('Verified specialty (optional)').fill('<invalid unsaved draft>');
    await page.getByRole('button', { name: 'Archive record' }).click();
    await expect(page.locator('.editor-workspace').getByRole('status')).toContainText('archived');
    expect(
      await db
        .collection('facultyprofiles')
        .countDocuments({ _id: new mongoose.Types.ObjectId(id), state: 'archived' }),
    ).toBe(1);
    await login(request, true);
    const denied = await request.patch(`/api/editor/directory/faculty/${facultyRecord.id}`, {
      headers: origin,
      data: {
        version: facultyRecord.version,
        action: 'publish',
        confirmAccuracy: true,
        content: facultyRecord.content,
      },
    });
    expect(denied.status()).toBe(403);
  });
  test('approved vacancies filter and link to complete honest details while private and expired roles stay hidden', async ({
    page,
    request,
  }) => {
    await login(request);
    const content = vacancyDraftSchema.parse({
      title: 'Synthetic Science Vacancy',
      slug: 'synthetic-science-vacancy',
      category: 'academic',
      employmentType: 'contract',
      location: 'Synthetic Campus — Local Test Only',
      summary: 'Synthetic role for acceptance; not an actual college vacancy.',
      description: 'Synthetic teaching responsibilities, recorded only for local testing.',
      requirements: ['Synthetic verified requirement'],
      applicationGuidance:
        'Synthetic recruitment guidance. Ask the institution to confirm the current process.',
      recruitmentStatus: 'open',
      closesAt: future,
      sourceReference: 'PRIVATE synthetic vacancy approval',
      publishedAt: past,
      developmentOnly: false,
    });
    jobRecord = await publish(request, await create(request, 'vacancies', content));
    await publish(
      request,
      await create(request, 'vacancies', {
        ...content,
        title: 'Synthetic Campus Vacancy',
        slug: 'synthetic-campus-vacancy',
        category: 'campus-support',
      }),
    );
    const hidden = await create(request, 'vacancies', {
      ...content,
      title: 'PRIVATE vacancy draft',
      slug: 'private-vacancy',
    });
    expect((await request.get(`/careers/${hidden.content.slug}`)).status()).toBe(404);
    await page.goto('/careers');
    await expect(page.locator('.vacancy-card')).toHaveCount(2);
    await responsive(page, 'careers-published');
    await axe(page);
    await page.getByLabel('Category', { exact: true }).selectOption('academic');

    await expect(page.locator('.vacancy-card')).toHaveCount(1);
    await shot(page, 'careers-filtered');
    await page.getByRole('link', { name: 'View vacancy', exact: true }).click();
    await expect(page).toHaveURL(/\/careers\/synthetic-science-vacancy$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(content.title);
    await expect(page.locator('main')).toContainText(
      'Read the role requirements, prepare a relevant resume',
    );
    await expect(page.locator('main')).not.toContainText('PRIVATE');
    await expect(page.locator('main input[type=file]')).toHaveCount(1);
    await responsive(page, 'vacancy-detail');
    await axe(page);
    await page.getByRole('link', { name: 'Ask about this vacancy' }).click();
    await expect(page.getByLabel('Inquiry category')).toHaveValue('general');
    await db
      .collection('vacancies')
      .updateOne(
        { _id: new mongoose.Types.ObjectId(jobRecord.id) },
        { $set: { closesAt: new Date(0) } },
      );
    expect((await request.get(`/careers/${content.slug}`)).status()).toBe(404);
    expect((await (await request.get('/api/careers?category=academic')).json()).data.total).toBe(0);
    await db
      .collection('vacancies')
      .updateOne(
        { _id: new mongoose.Types.ObjectId(jobRecord.id) },
        { $set: { closesAt: new Date(future) } },
      );
  });
  test('vacancy CMS closes a genuine fixture immediately and blocks stale or cross-origin updates', async ({
    page,
    request,
  }) => {
    await login(page.request);
    await page.goto(`/studio/directory/vacancies/${jobRecord.id}`);
    await expect(page.getByLabel('Vacancy title')).toBeEnabled();
    await page.getByLabel('Recruitment status').selectOption('closed');
    await page.getByRole('checkbox', { name: /I confirm management verification/ }).check();
    await page.getByRole('button', { name: 'Approve vacancy publication' }).click();
    await expect(page.locator('.editor-workspace').getByRole('status')).toContainText(
      'Publication approved',
    );
    await shot(page, 'vacancy-studio-closed');
    expect((await request.get('/careers/synthetic-science-vacancy')).status()).toBe(404);
    await page.goto('/careers');
    await expect(page.locator('.vacancy-card')).toHaveCount(1);
    await expect(page.locator('main')).not.toContainText('Synthetic Science Vacancy');
    await login(request);
    expect(
      (
        await request.patch(`/api/editor/directory/vacancies/${jobRecord.id}`, {
          headers: origin,
          data: { version: jobRecord.version, action: 'save-draft', content: jobRecord.content },
        })
      ).status(),
    ).toBe(409);
    expect(
      (
        await request.patch(`/api/editor/directory/vacancies/${jobRecord.id}`, {
          headers: { Origin: 'https://untrusted.example.test' },
          data: { version: 1, action: 'save-draft', content: jobRecord.content },
        })
      ).status(),
    ).toBe(403);
  });
});
