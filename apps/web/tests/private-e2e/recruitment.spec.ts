import { test, expect } from '@playwright/test';
import mongoose from 'mongoose';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { hashPassword } from '../../src/lib/auth/crypto';
import { resumePdf, resumeDocx } from '../fixtures/private';
const origin = { Origin: 'http://localhost:3900' },
  output = resolve(process.env.SCOTT_RECRUITMENT_EVIDENCE_DIR ?? '../../docs/evidence/phase-17');
const require = createRequire(import.meta.url);
let db: mongoose.Connection,
  jobId: mongoose.Types.ObjectId,
  hrId: mongoose.Types.ObjectId,
  adminId: mongoose.Types.ObjectId,
  reference: string;
const fields = {
  slug: 'synthetic-private-role',
  name: 'Synthetic Applicant',
  email: 'synthetic-job@example.test',
  phone: '+923001234567',
  summary: 'Synthetic qualifications and experience for local acceptance.',
  message: '',
  consent: 'true',
  website: '',
};
const pdf = { name: 'resume.pdf', mimeType: 'application/pdf', buffer: resumePdf() };
test.describe.serial('Private recruitment', () => {
  test.beforeAll(async () => {
    await mkdir(output, { recursive: true });
    db = await mongoose.createConnection(process.env.SCOTT_PRIVATE_TEST_URI!).asPromise();
    hrId = new mongoose.Types.ObjectId();
    adminId = new mongoose.Types.ObjectId();
    jobId = new mongoose.Types.ObjectId();
    const passwordHash = await hashPassword('Synthetic-private-password-only');
    await db.collection('editorialusers').insertMany([
      {
        _id: hrId,
        email: 'synthetic-hr@example.test',
        displayName: 'Synthetic HR Reviewer',
        role: 'Editor',
        enabled: true,
        recruitmentAccess: true,
        passwordHash,
      },
      {
        _id: adminId,
        email: 'synthetic-normal-admin@example.test',
        displayName: 'Synthetic Ordinary Admin',
        role: 'Admin',
        enabled: true,
        passwordHash,
      },
    ]);
    await db.collection('vacancies').insertOne({
      _id: jobId,
      slug: fields.slug,
      title: 'Synthetic private recruitment role',
      state: 'published',
      needsVerification: false,
      developmentOnly: false,
      approvedAt: new Date(),
      approvedBy: hrId,
      sourceReference: 'SYNTHETIC test approval only',
      recruitmentStatus: 'open',
      publishedAt: new Date(Date.now() - 60000),
      closesAt: new Date(Date.now() + 86400000),
      category: 'academic',
      employmentType: 'contract',
      location: 'Synthetic Campus',
      summary: 'Synthetic local vacancy, not an actual college opening.',
      description:
        'Synthetic responsibilities: support local testing of the private application workflow.',
      requirements: ['Synthetic qualification for acceptance testing'],
      applicationGuidance: 'Synthetic application instructions for local acceptance only.',
    });
  });
  test.afterAll(async () => {
    if (db) {
      await db
        .collection('editorialusers')
        .updateMany({ _id: { $in: [hrId, adminId] } }, { $set: { enabled: false } });
      await db.close();
    }
  });
  test('browser application persists privately, idempotent retry, acknowledgment in Mailpit and responsive accessibility', async ({
    page,
    request,
  }) => {
    await page.goto(`/careers/${fields.slug}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Synthetic private recruitment role',
    );
    await page.getByLabel('Full name', { exact: true }).fill(fields.name);
    await page.getByLabel('Email address', { exact: true }).fill(fields.email);
    await page.getByLabel('Phone', { exact: true }).fill(fields.phone);
    await page.getByLabel('Relevant qualifications and experience').fill(fields.summary);
    await page.getByLabel('Resume', { exact: true }).setInputFiles(pdf);
    await page.getByRole('checkbox').check();
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        window.scrollTo(0, 0);
      });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({ path: `${output}/application-${width}.png`, fullPage: true });
    }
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
    expect(
      (
        await page.evaluate(
          async () =>
            (
              await window.axe.run(document.querySelector('main')!, {
                runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
              })
            ).violations,
        )
      ).map((v) => v.id),
    ).toEqual([]);
    const saved = page.waitForResponse('/api/careers/apply');
    await page.getByRole('button', { name: 'Submit application' }).click();
    const response = await saved;
    expect(response.status(), await response.text()).toBe(201);
    reference = (await response.json()).data.reference;
    await expect(page.getByRole('status').filter({ hasText: 'Application receipt' })).toContainText(
      reference,
    );
    await page.getByRole('button', { name: 'Submit application' }).click();
    await expect
      .poll(async () => db.collection('jobapplications').countDocuments({ reference }))
      .toBe(1);
    const row = await db.collection('jobapplications').findOne({ reference });
    expect(row?.resume.bytes.length()).toBe(pdf.buffer.length);
    expect(row?.email).toBe(fields.email);
    const inbox = await (await request.get('http://127.0.0.1:8025/api/v1/messages')).json();
    const mail = inbox.messages.find((m: { Subject: string }) => m.Subject.includes(reference));
    expect(mail).toBeTruthy();
    const message = await (
      await request.get(`http://127.0.0.1:8025/api/v1/message/${mail.ID}`)
    ).json();
    expect(message.Attachments ?? []).toHaveLength(0);
    expect(message.Text).not.toContain(fields.summary);
    expect(
      (await request.get(`/api/editor/recruitment/resume?reference=${reference}`)).status(),
    ).toBe(401);
    expect((await request.get(`/careers/unknown-private-role`)).status()).toBe(404);
  });
  test('HR capability protects detail and resume, revocation is live and downloads audited', async ({
    page,
    request,
  }) => {
    expect(
      (
        await request.post('/api/auth/login', {
          headers: origin,
          data: {
            email: 'synthetic-normal-admin@example.test',
            password: 'Synthetic-private-password-only',
          },
        })
      ).status(),
    ).toBe(200);
    expect((await request.get('/api/editor/recruitment')).status()).toBe(403);
    expect(
      (await request.get(`/api/editor/recruitment/resume?reference=${reference}`)).status(),
    ).toBe(403);
    await page.goto('/studio');
    await page.getByLabel('Email').fill('synthetic-hr@example.test');
    await page.getByLabel('Password').fill('Synthetic-private-password-only');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('link', { name: 'Open confidential recruitment' })).toBeVisible();
    await page.getByRole('link', { name: 'Open confidential recruitment' }).click();
    await page.getByRole('button', { name: 'Load applications' }).click();
    await page.getByRole('button', { name: new RegExp(reference) }).click();
    await expect(page.locator('main')).toContainText(fields.summary);
    const download = await page.request.get(
      `/api/editor/recruitment/resume?reference=${reference}`,
    );
    expect(download.status()).toBe(200);
    expect(download.headers()['cache-control']).toContain('no-store');
    expect(download.headers()['content-disposition']).toContain('attachment');
    expect(await download.body()).toEqual(pdf.buffer);
    await page.screenshot({ path: `${output}/recruitment-desk.png`, fullPage: true });
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => window.scrollTo(0, 0));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({ path: `${output}/recruitment-desk-${width}.png`, fullPage: true });
    }
    expect(
      await db.collection('privateaccessaudits').countDocuments({ reference }),
    ).toBeGreaterThanOrEqual(2);
    await db
      .collection('editorialusers')
      .updateOne({ _id: hrId }, { $set: { recruitmentAccess: false } });
    expect(
      (await page.request.get(`/api/editor/recruitment/resume?reference=${reference}`)).status(),
    ).toBe(403);
  });
  test('server rejects invalid input, spoofed and oversized files, closed jobs and cross-origin submission', async ({
    request,
  }) => {
    const post = (patch: Record<string, string> = {}, file = pdf) =>
      request.post('/api/careers/apply', {
        headers: { ...origin, 'Idempotency-Key': crypto.randomUUID() },
        multipart: { ...fields, ...patch, file },
      });
    expect((await post({ email: 'bad-email' })).status()).toBe(422);
    expect(
      (
        await post(
          {},
          {
            ...pdf,
            buffer: Buffer.from(
              'This is not a PDF file despite the filename and MIME type.'.repeat(2),
            ),
          },
        )
      ).status(),
    ).toBe(422);
    expect((await post({}, { ...pdf, buffer: Buffer.alloc(3 * 1024 * 1024 + 1) })).status()).toBe(
      413,
    );
    expect(
      (
        await post(
          {},
          {
            name: 'resume.docx',
            mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            buffer: resumeDocx(true),
          },
        )
      ).status(),
    ).toBe(422);
    expect(
      (
        await request.post('/api/careers/apply', {
          headers: { Origin: 'https://example.invalid' },
          multipart: { ...fields, file: pdf },
        })
      ).status(),
    ).toBe(403);
    await db
      .collection('vacancies')
      .updateOne({ _id: jobId }, { $set: { recruitmentStatus: 'closed' } });
    expect((await request.get(`/careers/${fields.slug}`)).status()).toBe(404);
    expect((await post()).status()).toBe(404);
    expect(await db.collection('jobapplications').countDocuments()).toBe(1);
  });
});
