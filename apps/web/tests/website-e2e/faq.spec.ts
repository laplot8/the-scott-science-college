import { test, expect } from '@playwright/test';
import mongoose from 'mongoose';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { hashPassword } from '../../src/lib/auth/crypto';
const origin = { Origin: 'http://localhost:4000' },
  output = resolve(
    process.env.SCOTT_WEBSITE_EVIDENCE_ROOT
      ? process.env.SCOTT_WEBSITE_EVIDENCE_ROOT + '/faq'
      : '../../docs/evidence/phase-19',
  ),
  require = createRequire(import.meta.url);
let db: mongoose.Connection, userId: mongoose.Types.ObjectId, recordId: string;
test.describe.serial('Approved FAQ workflow', () => {
  test.beforeAll(async () => {
    await mkdir(output, { recursive: true });
    db = await mongoose.createConnection(process.env.SCOTT_WEBSITE_TEST_URI!).asPromise();
    userId = new mongoose.Types.ObjectId();
    await db.collection('editorialusers').insertOne({
      _id: userId,
      email: 'faq-admin@example.test',
      displayName: 'Synthetic FAQ administrator',
      role: 'Admin',
      enabled: true,
      passwordHash: await hashPassword('Synthetic-faq-password-only'),
    });
  });
  test.afterAll(async () => {
    await db.collection('editorialusers').updateOne({ _id: userId }, { $set: { enabled: false } });
    await db.close();
  });
  test('truthful empty FAQ and a working authenticated create/publish workflow', async ({
    page,
    request,
  }) => {
    await page.goto('/faq');
    await expect(page.getByRole('heading', { name: 'Answers are being reviewed' })).toBeVisible();
    expect((await request.get('/api/editor/website/faqs')).status()).toBe(401);
    await page.goto('/studio');
    await page.getByLabel('Email').fill('faq-admin@example.test');
    await page.getByLabel('Password').fill('Synthetic-faq-password-only');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('link', { name: 'Open FAQ desk' }).click();
    await page.getByLabel('Question', { exact: true }).fill('Synthetic admissions question?');
    await page.getByLabel('Question anchor').fill('synthetic-admissions');
    await page
      .getByLabel('Answer', { exact: true })
      .fill('Synthetic approved admissions answer for local tests only.');
    await page
      .getByLabel('Private source / management approval reference')
      .fill('PRIVATE synthetic test approval');
    await page.getByLabel('Publication instant').fill(new Date(Date.now() - 60000).toISOString());
    await page.getByLabel('Synthetic / development only').uncheck();
    const saved = page.waitForResponse(
      (r) => r.url().endsWith('/api/editor/website/faqs') && r.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Create draft', exact: true }).click();
    const response = await saved;
    expect(response.status(), await response.text()).toBe(201);
    recordId = (await response.json()).data.id;
    await page.getByLabel('I confirm current institutional accuracy and approval.').check();
    await page.getByRole('button', { name: 'Approve and publish' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Save state' })).toContainText(
      'published',
    );
    await page.goto('/faq');
    await expect(page.locator('main summary')).toContainText('Synthetic admissions question?');
    await page.locator('main summary').focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByText('Synthetic approved admissions answer for local tests only.', { exact: true }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Link to this answer' }).click();
    await expect(page.locator('#question-synthetic-admissions')).toHaveAttribute('open', '');
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => window.scrollTo(0, 0));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({ path: `${output}/faq-${width}.png`, fullPage: true });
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
    await page.getByLabel('Search questions').fill('no-such-answer');

    await expect(page.getByRole('heading', { name: 'No matching answers' })).toBeVisible();
    await page.getByRole('link', { name: 'Clear search' }).click();
    await page
      .getByRole('navigation', { name: 'FAQ categories' })
      .getByRole('link', { name: 'Scholarships' })
      .click();
    await expect(page.getByRole('heading', { name: 'No matching answers' })).toBeVisible();
  });
  test('works without JavaScript and reflects review/withdrawal with safe validation', async ({
    browser,
    request,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto(
        'http://localhost:4000/faq?question=synthetic-admissions#question-synthetic-admissions',
      );
      await expect(
        page.getByText('Synthetic approved admissions answer for local tests only.', {
          exact: true,
        }),
      ).toBeVisible();
      await page.locator('main summary').click();
      await expect(page.locator('main details')).not.toHaveAttribute('open');
    } finally {
      await context.close();
    }
    await request.post('/api/auth/login', {
      headers: origin,
      data: { email: 'faq-admin@example.test', password: 'Synthetic-faq-password-only' },
    });
    const dto = (await (await request.get(`/api/editor/website/faqs/${recordId}`)).json()).data;
    const result = await request.patch(`/api/editor/website/faqs/${recordId}`, {
      headers: origin,
      data: {
        version: dto.version,
        action: 'save-draft',
        content: { ...dto.content, answer: 'Synthetic changed answer awaiting approval.' },
      },
    });
    expect(result.status()).toBe(200);
    expect(await (await request.get('/faq')).text()).not.toContain(
      'Synthetic approved admissions answer',
    );
    expect(
      (
        await request.patch(`/api/editor/website/faqs/${recordId}`, {
          headers: { Origin: 'https://example.invalid' },
          data: { version: dto.version, action: 'archive' },
        })
      ).status(),
    ).toBe(403);
  });
});
