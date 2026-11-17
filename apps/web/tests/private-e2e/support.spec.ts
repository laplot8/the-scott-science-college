import { test, expect, type APIRequestContext } from '@playwright/test';
import mongoose from 'mongoose';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { hashPassword } from '../../src/lib/auth/crypto';
import { screenshotPng } from '../fixtures/private';
const origin = { Origin: 'http://localhost:3900' },
  output = resolve(process.env.SCOTT_SUPPORT_EVIDENCE_DIR ?? '../../docs/evidence/phase-18'),
  require = createRequire(import.meta.url);
let db: mongoose.Connection,
  reviewerId: mongoose.Types.ObjectId,
  ordinaryId: mongoose.Types.ObjectId,
  reference: string,
  followup: string;
const fields = {
  category: 'accessibility-issue',
  subject: 'Synthetic keyboard access issue',
  message: 'Synthetic website issue: keyboard focus needs review on a local test page.',
  name: '',
  email: 'synthetic-ticket@example.test',
  phone: '',
  consent: 'true',
  website: '',
};
async function mailLink(request: APIRequestContext, reference: string) {
  const inbox = await (await request.get('http://127.0.0.1:8025/api/v1/messages')).json();
  const mail = inbox.messages.find((m: { Subject: string }) => m.Subject.includes(reference));
  expect(mail).toBeTruthy();
  const message = await (
    await request.get(`http://127.0.0.1:8025/api/v1/message/${mail.ID}`)
  ).json();
  expect(message.Attachments ?? []).toHaveLength(0);
  expect(message.Text).not.toContain(fields.message);
  const link = message.Text.match(
    /http:\/\/localhost:3900\/report-a-problem\/follow-up#token=[^\s]+/,
  );
  expect(!!link).toBe(true);
  return link![0] as string;
}
test.describe.serial('Private website ticket lifecycle', () => {
  test.beforeAll(async () => {
    await mkdir(output, { recursive: true });
    db = await mongoose.createConnection(process.env.SCOTT_PRIVATE_TEST_URI!).asPromise();
    reviewerId = new mongoose.Types.ObjectId();
    ordinaryId = new mongoose.Types.ObjectId();
    const passwordHash = await hashPassword('Synthetic-ticket-password-only');
    await db.collection('editorialusers').insertMany([
      {
        _id: reviewerId,
        email: 'synthetic-support@example.test',
        displayName: 'Synthetic Support Reviewer',
        role: 'Editor',
        enabled: true,
        supportAccess: true,
        passwordHash,
      },
      {
        _id: ordinaryId,
        email: 'synthetic-support-admin@example.test',
        displayName: 'Synthetic Ordinary Administrator',
        role: 'Admin',
        enabled: true,
        passwordHash,
      },
    ]);
  });
  test.afterAll(async () => {
    if (db) {
      await db
        .collection('editorialusers')
        .updateMany({ _id: { $in: [reviewerId, ordinaryId] } }, { $set: { enabled: false } });
      await db.close();
    }
  });
  test('anonymous-name form, network retry, private PNG, actual MongoDB/Mailpit and responsive accessibility', async ({
    page,
    request,
  }) => {
    await page.goto('/report-a-problem');
    await expect(
      page.getByRole('link', { name: 'Request a confidential contact channel' }),
    ).toHaveAttribute('href', /confidential-contact-request/);
    await page.getByRole('link', { name: 'Request a confidential contact channel' }).click();
    await expect(page.getByLabel('Subject (optional)')).toHaveValue('Confidential contact request');
    await page.goto('/report-a-problem');
    await page.getByLabel('Category', { exact: true }).selectOption(fields.category);
    expect(await page.getByLabel('Category', { exact: true }).locator('option').count()).toBe(6);
    await page.getByLabel('Short subject').fill(fields.subject);
    await page.getByLabel('What happened?').fill(fields.message);
    await page.getByLabel('Email for private follow-up').fill(fields.email);
    await page
      .getByLabel('Screenshot (optional)')
      .setInputFiles({ name: 'screen.png', mimeType: 'image/png', buffer: screenshotPng(true) });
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
      await page.screenshot({ path: `${output}/report-${width}.png`, fullPage: true });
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
    await page.getByLabel('Screenshot (optional)').setInputFiles({
      name: 'large.png',
      mimeType: 'image/png',
      buffer: Buffer.alloc(3 * 1024 * 1024 + 1),
    });
    await page.getByRole('button', { name: 'Send report' }).click();
    await expect(page.locator('main').getByRole('alert')).toContainText(
      'Choose a file no larger than 3 MB.',
    );
    await page
      .getByLabel('Screenshot (optional)')
      .setInputFiles({ name: 'screen.png', mimeType: 'image/png', buffer: screenshotPng(true) });
    await page.route('**/api/support', (route) => route.abort());
    await page.getByRole('button', { name: 'Send report' }).click();
    await expect(page.locator('main').getByRole('alert')).toContainText('Your entries remain here');
    await expect(page.getByLabel('Short subject')).toHaveValue(fields.subject);
    await page.unroute('**/api/support');
    const saved = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/support') && response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Send report' }).click();
    const response = await saved;
    expect(response.status(), await response.text()).toBe(201);
    reference = (await response.json()).data.reference;
    await expect(page.getByRole('status').filter({ hasText: 'Ticket receipt' })).toContainText(
      reference,
    );
    const retried = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/support') && response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Send report' }).click();
    expect((await retried).status()).toBe(200);
    expect(await db.collection('supporttickets').countDocuments({ reference })).toBe(1);
    const row = await db.collection('supporttickets').findOne({ reference });
    expect(row?.name).toBe('');
    expect(row?.screenshot.bytes.buffer.includes(Buffer.from('Synthetic private metadata'))).toBe(
      false,
    );
    followup = await mailLink(request, reference);
    await page.goto(followup);
    await expect(page.getByRole('heading', { name: fields.subject, exact: true })).toBeVisible();
    await expect(page).toHaveURL('http://localhost:3900/report-a-problem/follow-up');
    expect((await request.get('/api/support/status')).status()).toBe(401);
    expect((await request.get(`/api/support/status?reference=${reference}`)).status()).toBe(422);
    await page.screenshot({ path: `${output}/follow-up-received.png`, fullPage: true });
  });
  test('staff assignment, internal notes, public reply, updated email and private follow-up', async ({
    page,
    browser,
    request,
  }) => {
    await page.goto(followup);
    await expect(page.getByRole('heading', { name: fields.subject, exact: true })).toBeVisible();
    const staff = await browser.newPage();
    try {
      await staff.goto('/studio');
      await staff.getByLabel('Email').fill('synthetic-support@example.test');
      await staff.getByLabel('Password').fill('Synthetic-ticket-password-only');
      await staff.getByRole('button', { name: 'Sign in' }).click();
      await expect(staff.getByRole('link', { name: 'Open website support desk' })).toBeVisible();
      await staff.getByRole('link', { name: 'Open website support desk' }).click();
      await staff.getByRole('button', { name: 'Load tickets', exact: true }).click();
      await staff.getByRole('button', { name: new RegExp(reference) }).click();
      const download = await staff.request.get(
        `/api/editor/support/screenshot?reference=${reference}`,
      );
      expect(download.status()).toBe(200);
      expect(download.headers()['cache-control']).toContain('no-store');
      expect(await download.body()).toEqual(screenshotPng());
      await staff.getByLabel('Ticket status', { exact: true }).selectOption('in_progress');
      await staff.getByLabel('Assigned reviewer').selectOption(String(reviewerId));
      await staff
        .getByLabel('Internal note (staff only)')
        .fill('PRIVATE staff note that must never reach the visitor.');
      await staff
        .getByLabel('Public reply (visible to this visitor)')
        .fill('Synthetic support reply: the keyboard issue is being checked.');
      const update = staff.waitForResponse(
        (response) =>
          response.url().endsWith('/api/editor/support') && response.request().method() === 'PATCH',
      );
      await staff.getByRole('button', { name: 'Save ticket update' }).click();
      expect((await update).status()).toBe(200);
      await expect(staff.getByRole('heading', { name: 'Audit history' })).toBeVisible();
      await expect(staff.locator('main')).toContainText('PRIVATE staff note');
      await expect(staff.getByRole('button', { name: new RegExp(reference) })).toContainText(
        'in progress',
      );
      for (const button of await staff.getByLabel('Dismiss notification').all())
        await button.click();
      await staff.screenshot({ path: `${output}/support-staff-history.png`, fullPage: true });
      for (const width of [360, 390, 768, 1024, 1440]) {
        await staff.setViewportSize({ width, height: 900 });
        await staff.evaluate(() => window.scrollTo(0, 0));
        expect(await staff.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await staff.screenshot({ path: `${output}/support-staff-${width}.png`, fullPage: true });
      }
      await page.getByRole('button', { name: 'Refresh ticket' }).click();
      await expect(page.locator('main')).toContainText('Synthetic support reply');
      await expect(page.locator('main')).not.toContainText('PRIVATE staff note');
      const dto = await (await page.request.get('/api/support/status')).json();
      for (const key of ['internal_note', 'actorId', 'assignedTo', 'screenshot', 'email'])
        expect(JSON.stringify(dto.data)).not.toContain(key);
      const inbox = await (await request.get('http://127.0.0.1:8025/api/v1/messages')).json();
      expect(
        inbox.messages.filter((m: { Subject: string }) => m.Subject.includes(reference)),
      ).toHaveLength(2);
      for (const width of [360, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => window.scrollTo(0, 0));
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await page.screenshot({ path: `${output}/follow-up-updated-${width}.png`, fullPage: true });
      }
      await db
        .collection('editorialusers')
        .updateOne({ _id: reviewerId }, { $set: { supportAccess: false } });
      expect((await staff.request.get('/api/editor/support')).status()).toBe(403);
    } finally {
      await staff.close();
    }
  });
  test('separate ticket sessions cannot enumerate or substitute another visitor ticket, and ordinary Admin is denied', async ({
    page,
    browser,
    request,
  }) => {
    const second = await request.post('/api/support', {
      headers: { ...origin, 'Idempotency-Key': crypto.randomUUID() },
      multipart: {
        ...fields,
        email: 'second-ticket@example.test',
        subject: 'Second synthetic private ticket',
      },
    });
    expect(second.status(), await second.text()).toBe(201);
    const otherReference = (await second.json()).data.reference,
      otherLink = await mailLink(request, otherReference);
    await page.goto(followup);
    await expect(page.getByRole('heading', { name: fields.subject, exact: true })).toBeVisible();
    const other = await browser.newPage();
    try {
      await other.goto(otherLink);
      await expect(
        other.getByRole('heading', { name: 'Second synthetic private ticket', exact: true }),
      ).toBeVisible();
      expect((await (await page.request.get('/api/support/status')).json()).data.reference).toBe(
        reference,
      );
      expect((await (await other.request.get('/api/support/status')).json()).data.reference).toBe(
        otherReference,
      );
      expect(
        (await page.request.get(`/api/support/status?reference=${otherReference}`)).status(),
      ).toBe(422);
    } finally {
      await other.close();
    }
    expect((await request.get('/api/editor/support')).status()).toBe(401);
    expect(
      (await request.get(`/api/editor/support/screenshot?reference=${reference}`)).status(),
    ).toBe(401);
    expect(
      (
        await request.post('/api/auth/login', {
          headers: origin,
          data: {
            email: 'synthetic-support-admin@example.test',
            password: 'Synthetic-ticket-password-only',
          },
        })
      ).status(),
    ).toBe(200);
    expect((await request.get('/api/editor/support')).status()).toBe(403);
    expect(
      (
        await request.post('/api/support/access', {
          headers: origin,
          data: { token: 'invalid-link' },
        })
      ).status(),
    ).toBe(422);
    await db
      .collection('supportsessions')
      .updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await page.request.get('/api/support/status')).status()).toBe(401);
    await page.getByRole('button', { name: 'Refresh ticket', exact: true }).click();
    await expect(page.locator('.ticket-history')).toHaveCount(0);
    await expect(
      page.getByRole('alert').filter({ hasText: 'Follow-up unavailable' }),
    ).toBeVisible();
  });
  test('validation, origin, unsafe images and rate-limit failure paths preserve stored tickets', async ({
    request,
  }) => {
    const send = (
      patch: Record<string, string>,
      file?: { name: string; mimeType: string; buffer: Buffer },
    ) =>
      request.post('/api/support', {
        headers: { ...origin, 'Idempotency-Key': crypto.randomUUID() },
        multipart: { ...fields, ...patch, ...(file ? { file } : {}) },
      });
    expect((await send({ email: 'bad' })).status()).toBe(422);
    expect((await send({ website: 'spam' })).status()).toBe(422);
    expect(
      (
        await send(
          {},
          { name: 'screen.png', mimeType: 'image/png', buffer: Buffer.from('<svg onload="bad"/>') },
        )
      ).status(),
    ).toBe(422);
    expect(
      (
        await request.post('/api/support', {
          headers: { Origin: 'https://example.invalid' },
          multipart: fields,
        })
      ).status(),
    ).toBe(403);
    let limited = await send({ website: 'spam' });
    for (let attempt = 0; attempt < 9 && limited.status() !== 429; attempt++)
      limited = await send({ website: 'spam' });
    expect(limited.status()).toBe(429);
    expect(limited.headers()['retry-after']).toBeTruthy();
    expect(await db.collection('supporttickets').countDocuments({ contractVersion: 2 })).toBe(2);
  });
});
