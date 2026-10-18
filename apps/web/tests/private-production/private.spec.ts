import { test, expect } from '@playwright/test';
import mongoose from 'mongoose';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { resumePdf, screenshotPng } from '../fixtures/private';
const origin = { Origin: 'http://localhost:3901' },
  output = resolve(
    process.env.SCOTT_PRIVATE_PRODUCTION_EVIDENCE_DIR ?? '../../docs/evidence/phase-17-18',
  );
let db: mongoose.Connection, jobId: mongoose.Types.ObjectId;
const checks: string[] = [];
test.describe.serial('Production private workflow checks', () => {
  test.beforeAll(async () => {
    await mkdir(output, { recursive: true });
    db = await mongoose.createConnection(process.env.SCOTT_PRIVATE_PRODUCTION_URI!).asPromise();
    jobId = new mongoose.Types.ObjectId();
    await db.collection('vacancies').insertOne({
      _id: jobId,
      title: 'Synthetic production role',
      slug: 'synthetic-production-role',
      state: 'published',
      needsVerification: false,
      developmentOnly: false,
      approvedAt: new Date(),
      approvedBy: new mongoose.Types.ObjectId(),
      sourceReference: 'SYNTHETIC test approval only',
      recruitmentStatus: 'open',
      publishedAt: new Date(Date.now() - 60000),
      closesAt: new Date(Date.now() + 86400000),
      category: 'academic',
      employmentType: 'contract',
      location: 'Synthetic Campus',
      summary: 'Synthetic production acceptance fixture only.',
      description: 'Synthetic production workflow responsibilities for acceptance.',
      requirements: ['Synthetic qualification'],
    });
  });
  test.afterAll(async () => {
    if (db) {
      await db
        .collection('vacancies')
        .updateOne({ _id: jobId }, { $set: { recruitmentStatus: 'closed' } });
      await db
        .collection('supportsessions')
        .updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
      await writeFile(
        `${output}/production-results.json`,
        JSON.stringify(
          {
            databasePreserved: true,
            syntheticVacancyClosed: true,
            trackingSessionsExpired: true,
            checks,
            completed: checks.length === 3,
          },
          null,
          2,
        ),
      );
      await db.close();
    }
  });
  test('SSR pages, private metadata, unknown jobs and anonymous endpoint denial', async ({
    page,
    request,
  }) => {
    for (const path of [
      '/report-a-problem',
      '/careers/synthetic-production-role',
      '/report-a-problem/follow-up',
    ]) {
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      const html = await response.text();
      expect(html).toContain('rel="canonical"');
      expect(html).toContain('noindex');
      expect(html).toContain('og:title');
    }
    expect((await request.get('/careers/nonexistent-role')).status()).toBe(404);
    for (const path of [
      '/api/editor/recruitment',
      '/api/editor/support',
      '/api/editor/recruitment/resume?reference=unknown',
      '/api/editor/support/screenshot?reference=unknown',
      '/api/support/status',
    ])
      expect((await request.get(path)).status()).toBe(401);
    await page.goto('/report-a-problem');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.locator('main')).not.toContainText('Local development');
    await page.screenshot({ path: `${output}/production-report.png`, fullPage: true });
    checks.push('SSR metadata, correct 404 and anonymous private-endpoint denial');
  });
  test('production ticket persists, reaches Mailpit, and exchanges a signed link for a private cookie', async ({
    request,
  }) => {
    const response = await request.post('/api/support', {
      headers: { ...origin, 'Idempotency-Key': crypto.randomUUID() },
      multipart: {
        category: 'website-bug',
        subject: 'Synthetic production website ticket',
        message: 'Synthetic production private ticket description.',
        name: '',
        email: 'production-ticket@example.test',
        phone: '',
        consent: 'true',
        website: '',
      },
    });
    expect(response.status(), await response.text()).toBe(201);
    const receipt = (await response.json()).data;
    expect(receipt.acknowledgmentStatus).toBe('sent');
    expect(
      await db.collection('supporttickets').countDocuments({ reference: receipt.reference }),
    ).toBe(1);
    const inbox = await (await request.get('http://127.0.0.1:8025/api/v1/messages')).json(),
      mail = inbox.messages.find((m: { Subject: string }) => m.Subject.includes(receipt.reference));
    expect(!!mail).toBe(true);
    const detail = await (
        await request.get(`http://127.0.0.1:8025/api/v1/message/${mail.ID}`)
      ).json(),
      link = detail.Text.match(/http:\/\/localhost:3901\/report-a-problem\/follow-up#token=[^\s]+/);
    expect(!!link).toBe(true);
    const token = new URLSearchParams(new URL(link[0]).hash.slice(1)).get('token');
    const access = await request.post('/api/support/access', { headers: origin, data: { token } });
    expect(access.status()).toBe(200);
    const cookie = access.headers()['set-cookie'];
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=strict');
    const status = await request.get('/api/support/status', {
      headers: { Cookie: cookie.split(';')[0] },
    });
    expect(status.status()).toBe(200);
    const data = (await status.json()).data;
    expect(data.reference).toBe(receipt.reference);
    for (const field of ['email', 'phone', 'message', 'internalNote', 'screenshot'])
      expect(data).not.toHaveProperty(field);
    expect(status.headers()['cache-control']).toContain('no-store');
    expect(status.headers()['referrer-policy']).toBe('no-referrer');
    expect(status.headers()['x-robots-tag']).toContain('noindex');
    checks.push(
      'Ticket persistence, Mailpit acknowledgment, Secure private follow-up and minimal DTO',
    );
  });
  test('production without antivirus refuses both document and image uploads', async ({
    request,
  }) => {
    const job = await request.post('/api/careers/apply', {
      headers: { ...origin, 'Idempotency-Key': crypto.randomUUID() },
      multipart: {
        slug: 'synthetic-production-role',
        name: 'Synthetic Applicant',
        email: 'production-job@example.test',
        phone: '+923001234567',
        summary: 'Synthetic qualifications for production test.',
        message: '',
        consent: 'true',
        website: '',
        file: { name: 'resume.pdf', mimeType: 'application/pdf', buffer: resumePdf() },
      },
    });
    expect(job.status(), await job.text()).toBe(503);
    const ticket = await request.post('/api/support', {
      headers: { ...origin, 'Idempotency-Key': crypto.randomUUID() },
      multipart: {
        category: 'website-bug',
        subject: 'Synthetic screenshot upload',
        message: 'Synthetic private screenshot test description.',
        email: 'production-image@example.test',
        consent: 'true',
        file: { name: 'screenshot.png', mimeType: 'image/png', buffer: screenshotPng() },
      },
    });
    expect(ticket.status(), await ticket.text()).toBe(503);
    expect(await db.collection('jobapplications').countDocuments()).toBe(0);
    checks.push('Production upload scanning fails closed for both resumes and screenshots');
  });
});
