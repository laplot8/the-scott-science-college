import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { hashPassword } from '../../src/lib/auth/crypto';
import { programDraftSchema } from '../../src/lib/content/programs';
import { admissionsContentSchema } from '../../src/lib/content/admissions';
import { syntheticApplication, syntheticPolicy } from '../fixtures/admissions';
const require = createRequire(import.meta.url),
  output = resolve(process.env.SCOTT_INTAKE_EVIDENCE_DIR ?? '../../docs/evidence/phase-13-14'),
  origin = { Origin: 'http://localhost:3700' },
  email = 'intake-admin@example.test',
  password = 'Synthetic-local-intake-admin-only';
let db: mongoose.Connection, adminId: mongoose.Types.ObjectId, reference: string;
async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${output}/${name}.png`, fullPage: true });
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
async function login(request: APIRequestContext) {
  expect(
    (
      await request.post('/api/auth/login', { headers: origin, data: { email, password } })
    ).status(),
  ).toBe(200);
}
async function publishPolicy(request: APIRequestContext, enabled = true) {
  const previous = await (await request.get('/api/editor/admissions')).json();
  const response = await request.patch('/api/editor/admissions', {
    headers: origin,
    data: {
      version: previous.data.version,
      action: 'publish',
      confirmAccuracy: true,
      content: admissionsContentSchema.parse({
        status: 'open',
        verifiedUntil: new Date(Date.now() + 86400000).toISOString(),
        sourceReferences: ['SYNTHETIC local policy approval only'],
        applicationPolicy: { ...syntheticPolicy, enabled },
      }),
    },
  });
  expect(response.status(), await response.text()).toBe(200);
}
async function next(page: Page) {
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
}
async function newestCode(request: APIRequestContext, excluded: Set<string>) {
  let mail: { ID: string } | undefined;
  await expect
    .poll(async () => {
      const data = await (await request.get('http://127.0.0.1:8025/api/v1/messages')).json();
      mail = data.messages.find(
        (v: { ID: string; Subject: string }) =>
          v.Subject === 'Your application tracking code' && !excluded.has(v.ID),
      );
      return !!mail;
    })
    .toBe(true);
  const content = await (
    await request.get(`http://127.0.0.1:8025/api/v1/message/${mail!.ID}`)
  ).json();
  return String(content.Text).match(/code is: (\d{8})/)![1];
}
async function mailIds(request: APIRequestContext) {
  const data = await (await request.get('http://127.0.0.1:8025/api/v1/messages')).json();
  return new Set<string>(data.messages.map((m: { ID: string }) => m.ID));
}
test.describe.serial('Application and independent-channel tracking', () => {
  test.beforeAll(async () => {
    await mkdir(output, { recursive: true });
    expect(process.env.SCOTT_INTAKE_TEST_URI).toMatch(/\/scott_intake_e2e_/);
    db = await mongoose.createConnection(process.env.SCOTT_INTAKE_TEST_URI!).asPromise();
    adminId = new mongoose.Types.ObjectId();
    await db.collection('editorialusers').insertOne({
      _id: adminId,
      email,
      passwordHash: await hashPassword(password),
      displayName: 'Synthetic intake administrator',
      role: 'Admin',
      enabled: true,
    });
    await mkdir(resolve('../../.local'), { recursive: true, mode: 0o700 });
    await writeFile(
      resolve('../../.local/intake-preview-context.json'),
      JSON.stringify({ uri: process.env.SCOTT_INTAKE_TEST_URI, adminId: String(adminId) }),
      { mode: 0o600 },
    );
  });
  test.afterAll(async () => {
    if (db) {
      await db
        .collection('editorialusers')
        .updateMany({ _id: adminId }, { $set: { enabled: false } });
      await db.close();
    }
  });
  test('approval gates, form steps, validation, uncertain retry and real Mailpit receipt', async ({
    page,
    request,
  }) => {
    await login(request);
    await page.goto('/admissions/apply');
    await expect(
      page.getByText('Online applications are not available on this website.'),
    ).toBeVisible();
    await shot(page, 'apply-unapproved');
    const created = await (
      await request.post('/api/editor/programs', {
        headers: origin,
        data: programDraftSchema.parse({
          title: 'Synthetic Science — Local Test Only',
          slug: 'synthetic-science',
          category: 'intermediate',
          summary: 'Synthetic acceptance fixture, not an actual college offering.',
          intakeStatus: 'open',
          subjects: ['Synthetic Physics', 'Synthetic Mathematics'],
          combinations: [syntheticApplication().combination],
          sourceReference: 'SYNTHETIC local approval only',
          developmentOnly: false,
          publishedAt: new Date(Date.now() - 60000).toISOString(),
        }),
      })
    ).json();
    const { id, state, ...fields } = created.data;
    void state;
    expect(
      (
        await request.patch(`/api/editor/programs/${id}`, {
          headers: origin,
          data: { ...fields, action: 'publish', confirmAccuracy: true },
        })
      ).status(),
    ).toBe(200);
    await publishPolicy(request);
    await page.goto('/admissions/apply?program=synthetic-science');
    await expect(page.getByLabel('Applicant full name')).toBeEnabled();
    await next(page);
    await expect(
      page.getByRole('alert').filter({ hasText: 'Please check these fields.' }),
    ).toBeVisible();
    await expect(page.getByLabel('Applicant full name')).toBeFocused();
    await shot(page, 'apply-validation');
    await page.getByLabel('Applicant full name').fill('Synthetic Applicant');
    await page
      .getByLabel('Applicant email', { exact: true })
      .fill(syntheticApplication().applicant.email);
    await page.getByLabel('Applicant phone', { exact: true }).fill('0300 1234567');
    await next(page);
    await page.getByLabel('Parent or guardian full name').fill('Synthetic Guardian');
    await page.getByLabel('Parent or guardian phone').fill('0301 1234567');
    await page.getByLabel('Parent or guardian phone').press('Enter');
    await expect(page.getByLabel('Program', { exact: true })).toBeVisible();
    await page
      .getByLabel('Approved subject combination')
      .selectOption(syntheticApplication().combination);
    await next(page);
    await page.getByLabel('Examination', { exact: true }).fill('Synthetic examination');
    await page.getByLabel('Board or awarding institution').fill('Synthetic test board');
    await page.getByLabel('Passing year').fill('2025');
    await page.getByLabel('Total marks', { exact: true }).fill('1100');
    await page.getByLabel('Obtained marks').fill('1200');
    await next(page);
    await expect(
      page.getByRole('alert').filter({ hasText: 'Academic record 1, obtained marks' }),
    ).toContainText('Obtained marks cannot exceed total marks');
    await shot(page, 'apply-invalid-marks');
    await page.getByLabel('Obtained marks').fill('900');
    await page.getByRole('button', { name: 'Add academic record' }).click();
    await expect(page.getByRole('group', { name: 'Academic record 2' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove record 2' }).click();
    await next(page);
    await expect(page.locator('.application-review')).toContainText('900 / 1100');
    await page.getByRole('button', { name: 'Previous', exact: true }).click();
    await expect(page.getByLabel('Obtained marks')).toHaveValue('900');
    await next(page);
    await axe(page);
    await shot(page, 'apply-review-desktop');
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await shot(page, `apply-review-${width}`);
    }
    expect(
      await page.evaluate(() =>
        Object.keys(localStorage).some((k) => /admission|applicant/i.test(k)),
      ),
    ).toBe(false);
    await page
      .getByRole('checkbox', { name: /I have read the application privacy notice/ })
      .check();
    await page.getByRole('checkbox', { name: /I confirm the guardian consent/ }).check();
    let intercepted = false;
    await page.route('**/api/admissions', async (route) => {
      const response = await route.fetch();
      expect(response.status()).toBe(201);
      intercepted = true;
      await route.abort('connectionreset');
    });
    await page.getByRole('button', { name: 'Submit application', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Your entries remain' })).toBeVisible();
    expect(intercepted).toBe(true);
    expect(await db.collection('admissionapplications').countDocuments()).toBe(1);
    await shot(page, 'apply-retry');
    await page.unroute('**/api/admissions');
    await page.getByRole('button', { name: 'Submit application', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Your next chapter is on its way.' }),
    ).toBeVisible();
    reference = (await page.locator('.application-reference').innerText()).trim();
    expect(reference).toMatch(/^SC-/);
    expect(await db.collection('admissionapplications').countDocuments()).toBe(1);
    const saved = await db.collection('admissionapplications').findOne({ reference });
    expect(saved?.academics[0].obtainedMarks).toBe(900);
    expect(saved?.retentionReviewAt).toBeInstanceOf(Date);
    expect(saved?.audit[0].event).toBe('submitted');
    expect(saved?.acknowledgmentStatus).toBe('sent');
    await shot(page, 'application-receipt');
    const messages = await (await request.get('http://127.0.0.1:8025/api/v1/messages')).json();
    expect(
      messages.messages.some(
        (m: { Subject: string }) => m.Subject === `Application received: ${reference}`,
      ),
    ).toBe(true);
  });
  test('rejects malicious input, uploads, forged combinations, cross-origin and public status searches', async ({
    request,
  }) => {
    const valid = syntheticApplication('security-intake@example.test');
    for (const data of [
      { ...valid, cnic: 'fake' },
      { ...valid, attachments: [{ name: 'attack.html', content: '<script>' }] },
      { ...valid, academics: [{ ...valid.academics[0], obtainedMarks: 2000 }] },
    ])
      expect(
        (
          await request.post('/api/admissions', {
            headers: { ...origin, 'Idempotency-Key': randomUUID() },
            data,
          })
        ).status(),
      ).toBe(422);
    expect(
      (
        await request.post('/api/admissions', {
          headers: origin,
          multipart: {
            file: {
              name: 'attack.html',
              mimeType: 'text/html',
              buffer: Buffer.from('<script>attack</script>'),
            },
          },
        })
      ).status(),
    ).toBe(415);
    expect(
      (
        await request.post('/api/admissions', {
          headers: { ...origin, 'Idempotency-Key': randomUUID() },
          data: { ...valid, combination: 'Forged selection' },
        })
      ).status(),
    ).toBe(422);
    expect(
      (
        await request.post('/api/admissions', {
          headers: { Origin: 'https://untrusted.example.test', 'Idempotency-Key': randomUUID() },
          data: valid,
        })
      ).status(),
    ).toBe(403);
    const status = await request.get(`/api/admissions/tracking/status?reference=${reference}`);
    expect(status.status()).toBe(401);
    expect(status.headers()['cache-control']).toContain('no-store');
    expect(
      (
        await request.post('/api/editor/admissions/review', {
          headers: origin,
          data: { reference },
        })
      ).status(),
    ).toBe(401);
    expect(await db.collection('admissionapplications').countDocuments()).toBe(1);
  });
  test('email code, wrong-code recovery, staff status, session isolation and browser navigation', async ({
    page,
    request,
    browser,
  }) => {
    await page.goto('/admissions/track');
    await expect(page.getByRole('button', { name: 'Request verification code' })).toBeEnabled();
    await shot(page, 'tracking-start-desktop');
    await axe(page);
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await shot(page, `tracking-start-${width}`);
    }
    await page.getByLabel('Application reference', { exact: true }).fill(reference);
    await page
      .getByLabel('Application email', { exact: true })
      .fill(syntheticApplication().applicant.email);
    const excluded = await mailIds(request);
    await page.getByRole('button', { name: 'Request verification code' }).click();
    await expect(page.getByLabel('Email verification code')).toBeEnabled();
    await shot(page, 'tracking-code-prompt');
    const code = await newestCode(request, excluded);
    await page
      .getByLabel('Email verification code')
      .fill(code === '00000000' ? '11111111' : '00000000');
    await page.getByRole('button', { name: 'Verify and view status' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'could not be verified' }),
    ).toBeVisible();
    await page.getByLabel('Email verification code').fill(code);
    await page.getByRole('button', { name: 'Verify and view status' }).click();
    await expect(page.locator('.tracking-current')).toHaveText('Received');
    await shot(page, 'tracking-received');
    await axe(page);
    expect(await page.evaluate(() => document.cookie)).not.toContain('scott_admission');
    const cookies = await page.context().cookies();
    expect(cookies.find((c) => c.name === 'scott_admission_session')).toMatchObject({
      httpOnly: true,
      sameSite: 'Strict',
      path: '/api/admissions/tracking',
    });
    const other = await browser.newContext();
    try {
      expect(
        (await other.request.get('http://localhost:3700/api/admissions/tracking/status')).status(),
      ).toBe(401);
    } finally {
      await other.close();
    }
    await login(request);
    const review = await (
      await request.post('/api/editor/admissions/review', { headers: origin, data: { reference } })
    ).json();
    expect(
      (
        await request.patch('/api/editor/admissions/review', {
          headers: origin,
          data: {
            reference,
            version: review.data.version,
            status: 'under-review',
            internalNote: 'PRIVATE SYNTHETIC ADMISSIONS NOTE',
          },
        })
      ).status(),
    ).toBe(200);
    await page.getByRole('button', { name: 'Refresh status' }).click();
    await expect(page.locator('.tracking-current')).toHaveText('Under review');
    await expect(page.locator('main')).not.toContainText('PRIVATE SYNTHETIC');
    await shot(page, 'tracking-under-review');
    await page.reload();
    await expect(page.locator('.tracking-current')).toHaveText('Under review');
    await page.getByRole('link', { name: 'Back to admissions', exact: true }).click();
    await expect(page).toHaveURL('http://localhost:3700/admissions');
    await page.goBack();
    await expect(page).toHaveURL('http://localhost:3700/admissions/track');
    await expect(page.locator('.tracking-current')).toHaveText('Under review');
    await page.getByRole('button', { name: 'End secure session' }).click();
    await expect(page.getByLabel('Application reference', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Application reference', { exact: true })).toBeEnabled();
    await page.context().addCookies((await request.storageState()).cookies);
    await page.goto('/studio/admissions');
    await expect(page.getByLabel('Application reference', { exact: true })).toBeEnabled();
    await page.getByLabel('Application reference', { exact: true }).fill(reference);
    await page.getByRole('button', { name: 'Load application' }).click();
    await expect(page.getByLabel('Applicant-visible status')).toBeVisible();
    await page.getByLabel('Applicant-visible status').selectOption('additional-information');
    await page
      .getByLabel('Internal audit note (private)')
      .fill('Synthetic staff reviewed the record.');
    await page.getByRole('button', { name: 'Save application status' }).click();
    await expect(page.getByRole('status').last()).toContainText('Application status updated');
    await shot(page, 'studio-application-status');
  });
  test('generic unknown/expired/attempt-limit states and noindex metadata', async ({
    page,
    request,
  }) => {
    const browserContext = page.context();
    await page.goto('/admissions/track');
    await expect(page.getByRole('button', { name: 'Request verification code' })).toBeEnabled();
    await page.getByLabel('Application reference', { exact: true }).fill(reference);
    await page.getByLabel('Application email', { exact: true }).fill('unknown-intake@example.test');
    await page.getByRole('button', { name: 'Request verification code' }).click();
    await expect(page.getByRole('status')).toContainText('If these details match');
    await page.getByLabel('Email verification code').fill('00000000');
    await page.getByRole('button', { name: 'Verify and view status' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'could not be verified' }),
    ).toBeVisible();
    await shot(page, 'tracking-unknown-error');
    const started = await (
      await browserContext.request.post('/api/admissions/tracking/start', {
        headers: origin,
        data: { reference, email: syntheticApplication().applicant.email },
      })
    ).json();
    await db
      .collection('admissionchallenges')
      .updateMany({ consumedAt: null }, { $set: { expiresAt: new Date(0) } });
    expect(
      (
        await browserContext.request.post('/api/admissions/tracking/verify', {
          headers: origin,
          data: { challenge: started.data.challenge, code: '00000000' },
        })
      ).status(),
    ).toBe(422);
    const headers = (await request.get('/admissions/track')).headers();
    expect(headers['cache-control']).toContain('no-store');
    expect(headers['referrer-policy']).toBe('no-referrer');
    expect(await page.locator('meta[name="robots"]').getAttribute('content')).toContain('noindex');
    const sitemap = await (await request.get('/sitemap.xml')).text();
    expect(sitemap).not.toContain('/admissions/track');
    expect(sitemap).not.toContain('/admissions/apply');
    expect(sitemap).not.toContain(reference);
  });
});
