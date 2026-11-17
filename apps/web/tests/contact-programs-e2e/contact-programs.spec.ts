import {
  expect,
  test,
  type Page,
  type APIRequestContext,
  type APIResponse,
} from '@playwright/test';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { hashPassword } from '../../src/lib/auth/crypto';
import { programDraftSchema } from '../../src/lib/content/programs';
import { karachiInput } from '../../src/lib/content/news';
import type { EditorProgram } from '../../src/services/program-editor';
const require = createRequire(import.meta.url),
  output = resolve(process.env.SCOTT_CONTACT_EVIDENCE_DIR ?? '../../docs/evidence/phase-09-10'),
  origin = { Origin: 'http://localhost:3300' },
  email = 'program-admin@example.test',
  password = 'Synthetic-program-browser-password-only',
  past = new Date(Date.now() - 60000).toISOString();
let db: mongoose.Connection, adminId: mongoose.Types.ObjectId;
async function json<T>(response: APIResponse, status = 200): Promise<T> {
  const body = (await response.json()) as { data: T };
  expect(response.status(), JSON.stringify(body)).toBe(status);
  return body.data;
}
function fields(record: EditorProgram) {
  const { id, state, ...data } = record;
  void id;
  void state;
  return data;
}
async function login(request: APIRequestContext) {
  expect(
    (
      await request.post('/api/auth/login', { headers: origin, data: { email, password } })
    ).status(),
  ).toBe(200);
}
async function create(request: APIRequestContext, slug: string, category = 'intermediate') {
  return json<EditorProgram>(
    await request.post('/api/editor/programs', {
      headers: origin,
      data: programDraftSchema.parse({
        title: `Synthetic program ${slug}`,
        slug,
        category,
        summary: 'Synthetic program fixture; not an approved college offering.',
        subjects: ['Physics', 'Computing'],
        sourceReference: 'Synthetic isolated test approval',
        developmentOnly: false,
        publishedAt: past,
      }),
    }),
    201,
  );
}
async function publish(request: APIRequestContext, record: EditorProgram) {
  return json<EditorProgram>(
    await request.patch(`/api/editor/programs/${record.id}`, {
      headers: origin,
      data: { ...fields(record), action: 'publish', confirmAccuracy: true },
    }),
  );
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
  expect(violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) }))).toEqual([]);
}
async function shot(page: Page, name: string) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await page.screenshot({ path: `${output}/${name}.png`, fullPage: true, caret: 'initial' });
}
test.describe.serial('Contact and Academics in an isolated database', () => {
  test.beforeAll(async () => {
    await mkdir(output, { recursive: true });
    expect(process.env.SCOTT_CONTACT_TEST_URI).toMatch(/\/scott_contact_e2e_/);
    db = await mongoose.createConnection(process.env.SCOTT_CONTACT_TEST_URI!).asPromise();
    adminId = new mongoose.Types.ObjectId();
    await db.collection('editorialusers').insertOne({
      _id: adminId,
      email,
      displayName: 'Synthetic program admin',
      role: 'Admin',
      passwordHash: await hashPassword(password),
      enabled: true,
    });
  });
  test.afterAll(async () => {
    if (db) {
      await db
        .collection('editorialusers')
        .updateOne({ _id: adminId }, { $set: { enabled: false } });
      await db.close();
    }
  });
  test('empty Contact and Academics fit every breakpoint and remain truthful and accessible', async ({
    page,
    request,
  }) => {
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [path, name] of [
        ['/contact', 'contact-empty'],
        ['/academics', 'academics-empty'],
      ]) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await shot(page, `${name}-${width}`);
      }
    }
    await axe(page);
    await page.goto('/contact');
    await axe(page);
    await expect(page.getByTitle('The Scott Science College on Google Maps')).toHaveCount(1);
    await expect(page.getByRole('link', { name: '+92 (55) 6798418' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Send inquiry', exact: true }).click();
    await expect(page.locator('#name')).toBeFocused();
    await expect(page.locator('#name-error')).not.toBeEmpty();
    await shot(page, 'contact-validation');
    expect((await request.get('/api/editor/programs')).status()).toBe(401);
    expect((await request.get('/api/programs?category=invalid')).status()).toBe(422);
    expect((await request.get('/api/programs?q%5B%24ne%5D=x')).status()).toBe(422);
  });
  test('a real inquiry survives a failed attempt, prevents duplicate clicks and produces both local emails', async ({
    page,
    request,
  }) => {
    await page.goto('/contact');
    const recipient = `contact-${randomUUID()}@example.test`;
    await page.getByLabel('Name', { exact: true }).fill('Synthetic Contact browser fixture');
    await page.getByLabel('Email address').fill(recipient);
    await page.getByLabel('Phone (optional)').fill('+92 300 0000000');
    await page.getByLabel('Inquiry category').selectOption('programs');
    await page.getByLabel('Subject (optional)').fill('Synthetic program question');
    await page
      .getByLabel('Message', { exact: true })
      .fill('Synthetic private message, not real student data.');
    await page.getByRole('checkbox').check();
    await page.route('**/api/contact', (route) => route.abort('failed'), { times: 1 });
    await page.getByRole('button', { name: 'Send inquiry', exact: true }).click();
    await expect(page.locator('form').getByRole('alert')).toContainText('message remains');
    await expect(page.getByLabel('Message', { exact: true })).toHaveValue(
      'Synthetic private message, not real student data.',
    );
    await shot(page, 'contact-retry');
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let payload: unknown,
      key = '';
    await page.route(
      '**/api/contact',
      async (route) => {
        payload = route.request().postDataJSON();
        key = route.request().headers()['idempotency-key'];
        const response = await route.fetch();
        await gate;
        await route.fulfill({ response });
      },
      { times: 1 },
    );
    await page.getByRole('button', { name: 'Retry inquiry' }).click();
    await expect(page.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    await expect(page.getByLabel('Message', { exact: true })).toBeDisabled();
    release();
    await expect(page.locator('form').getByRole('status')).toContainText(
      'acknowledgment was captured locally',
    );
    const receipt = await page.locator('form').getByRole('status').textContent(),
      reference = receipt!.match(/SC-[a-f0-9-]+/)![0];
    await shot(page, 'contact-saved');
    const record = await db.collection('contactinquiries').findOne({ reference });
    expect(record).toMatchObject({
      email: recipient,
      category: 'programs',
      subject: 'Synthetic program question',
      notificationStatus: 'sent',
      acknowledgmentStatus: 'sent',
      status: 'received',
    });
    expect(
      (
        await request.post('/api/contact', {
          headers: { ...origin, 'Idempotency-Key': key },
          data: payload,
        })
      ).status(),
    ).toBe(200);
    expect(await db.collection('contactinquiries').countDocuments({ reference })).toBe(1);
    const inbox = await fetch('http://127.0.0.1:8025/api/v1/messages').then((r) => r.json());
    const messages = inbox.messages.filter((v: { Subject: string }) =>
      v.Subject.includes(reference),
    );
    expect(messages).toHaveLength(2);
    expect(
      messages.some((v: { To: { Address: string }[] }) =>
        v.To.some((a) => a.Address === recipient),
      ),
    ).toBe(true);
    await axe(page);
  });
  test('approved settings, single-page programs, API pagination and inquiry links use real data', async ({
    page,
    request,
  }) => {
    await db.collection('sitesettings').insertOne({
      key: 'publicContact',
      value: {
        phone: '+92 300 0000000',
        email: 'synthetic-campus@example.test',
        address: 'Synthetic address for layout testing only',
        officeHours: [{ label: 'Synthetic test hours', hours: '09:00–12:00' }],
        coordinates: { latitude: 0, longitude: 0 },
      },
      needsVerification: false,
      approvedAt: new Date(),
      approvedBy: adminId,
    });
    await page.goto('/contact');
    await expect(page.getByRole('link', { name: '+92 300 0000000' }).first()).toHaveAttribute(
      'href',
      'tel:+923000000000',
    );
    await expect(page.getByRole('link', { name: 'Get directions', exact: false })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&destination=0,0',
    );
    await expect(page.getByTitle('The Scott Science College on Google Maps')).toHaveCount(1);
    await shot(page, 'contact-approved-fixture');
    await axe(page);
    await login(request);
    for (let i = 0; i < 5; i++)
      await publish(
        request,
        await create(request, `physics-${i}`, i === 4 ? 'undergraduate' : 'intermediate'),
      );
    const privateRecord = await create(request, 'private-draft');
    expect((await request.get(`/academics/${privateRecord.slug}`)).status()).toBe(404);
    const first = await json<{
      items: { slug: string }[];
      total: number;
      page: number;
      pages: number;
    }>(await request.get('/api/programs?limit=2&page=1'));
    const second = await json<typeof first>(await request.get('/api/programs?limit=2&page=2'));
    expect(first).toMatchObject({ total: 5, page: 1, pages: 3 });
    expect(second).toMatchObject({ total: 5, page: 2, pages: 3 });
    expect(first.items).toHaveLength(2);
    expect(second.items).toHaveLength(2);
    expect(new Set([...first.items, ...second.items].map((item) => item.slug)).size).toBe(4);
    for (const result of [first, second])
      expect(result.items.map((item) => item.slug)).not.toContain(privateRecord.slug);
    await page.goto('/academics?limit=2&page=2');
    await expect(page.locator('.academic-card')).toHaveCount(5);
    await expect(page.locator('#program-results-summary')).toHaveText('Showing all 5 programs');
    await expect(page.getByRole('navigation', { name: 'Pagination' })).toHaveCount(0);
    await expect(page.locator('.academic-card').filter({ hasText: 'private-draft' })).toHaveCount(
      0,
    );
    await page.reload();
    await expect(page.locator('.academic-card')).toHaveCount(5);
    await page
      .getByRole('navigation', { name: 'Program categories' })
      .getByRole('link', { name: 'Undergraduate', exact: true })
      .click();
    await expect(page.locator('.academic-card')).toHaveCount(1);
    await page.goBack();
    await expect(page.locator('.academic-card')).toHaveCount(5);
    await page.goForward();
    await expect(page.locator('.academic-card')).toHaveCount(1);
    await page.getByLabel('Search programs').fill('no-matching-subject');

    await expect(
      page.getByRole('heading', { name: 'No programs match your search.' }),
    ).toBeVisible();
    await shot(page, 'academics-no-results');
    await page.getByRole('link', { name: 'Clear filters' }).click();
    await expect(page).toHaveURL(/\/academics$/);
    await expect(page.locator('.academic-card')).toHaveCount(5);
    await page.getByLabel('Search programs').fill('Physics');
    await expect(page).toHaveURL(/q=Physics/);

    await expect(page.locator('.academic-card')).toHaveCount(5);
    await page
      .locator('.academic-card')
      .first()
      .getByRole('link', { name: /Ask about this program/ })
      .click();
    await expect(page).toHaveURL(/\/contact\?program=physics-/);
    await expect(page.getByLabel('Subject (optional)')).toHaveValue(
      /Admissions inquiry: Synthetic program/,
    );
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/academics');
      await expect(page.locator('.academic-card')).toHaveCount(5);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await shot(page, `academics-fixture-${width}`);
    }
    await axe(page);
  });
  test('the program editor publishes, updates the listing on reapproval, and archives without deleting', async ({
    page,
    request,
  }) => {
    await login(page.request);
    await page.goto('/studio');
    await page.getByRole('link', { name: 'Open program desk' }).click();
    await page.getByRole('link', { name: 'Create program', exact: true }).click();
    await page.getByLabel('Program title', { exact: true }).fill('Synthetic studio program');
    await page.getByLabel('Program URL slug').fill('studio-program');
    await page.getByLabel('Verified program category').selectOption('associate');
    await page.getByLabel('Program summary').fill('Synthetic studio summary');
    await page
      .getByLabel('Program source / approval reference')
      .fill('Synthetic fixture approval only');
    await page.getByLabel('Development/test program (cannot be published)').uncheck();
    await page.getByLabel('Program publication date & time').fill(karachiInput(past));
    await page.getByRole('button', { name: 'Save program draft' }).click();
    await expect(page).toHaveURL(/\/studio\/programs\/[a-f0-9]{24}$/);
    await page
      .getByLabel('I have verified this program’s current offering', { exact: false })
      .check();
    await page.getByRole('button', { name: 'Approve program publication' }).click();
    await expect(page.locator('.editor-workspace').getByRole('status')).toContainText(
      'publication approved',
    );
    await shot(page, 'program-studio-published');
    await axe(page);
    const currentUrl = page.url();
    await page.getByLabel('Program summary').fill('Updated synthetic studio summary');
    await page.getByRole('button', { name: 'Save program draft' }).click();
    await expect(page.locator('.editor-workspace').getByRole('status')).toContainText(
      'draft saved',
    );
    expect((await request.get('/academics/studio-program')).status()).toBe(404);
    await page
      .getByLabel('I have verified this program’s current offering', { exact: false })
      .check();
    await page.getByRole('button', { name: 'Approve program publication' }).click();
    await expect(page.locator('.editor-workspace').getByRole('status')).toContainText(
      'publication approved',
    );
    await page.goto('/academics?q=studio');
    await expect(page.locator('.academic-card')).toContainText('Updated synthetic studio summary');
    await page.goto(currentUrl);
    await page.getByRole('button', { name: 'Archive program', exact: true }).click();
    await expect(page.locator('.editor-workspace').getByRole('status')).toContainText('archived');
    expect((await request.get('/academics/studio-program')).status()).toBe(404);
    expect(
      await db.collection('programs').countDocuments({ slug: 'studio-program', state: 'archived' }),
    ).toBe(1);
  });
  test('Contact rejects invalid, injection, origin and rate-limited submissions with consistent errors', async ({
    request,
  }) => {
    const payload = {
        name: 'Synthetic rate fixture',
        email: 'rate-phase09@example.test',
        message: 'Synthetic rate test only',
        consent: true,
      },
      key = randomUUID();
    for (const extra of [
      { consent: false },
      { website: 'spam.test' },
      { message: '<script>alert(1)</script>' },
    ])
      expect(
        (
          await request.post('/api/contact', {
            headers: { ...origin, 'Idempotency-Key': randomUUID() },
            data: { ...payload, ...extra },
          })
        ).status(),
      ).toBe(422);
    expect(
      (
        await request.post('/api/contact', {
          headers: { Origin: 'https://external.test', 'Idempotency-Key': key },
          data: payload,
        })
      ).status(),
    ).toBe(403);
    let limited = false;
    for (let i = 0; i < 11; i++) {
      const response = await request.post('/api/contact', {
        headers: { ...origin, 'Idempotency-Key': key },
        data: payload,
      });
      if (response.status() === 429) {
        limited = true;
        expect((await response.json()).error.code).toBe('RATE_LIMITED');
        break;
      }
      expect([200, 201]).toContain(response.status());
    }
    expect(limited).toBe(true);
  });
});
