import { test, expect, type BrowserContext } from '@playwright/test';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { hashPassword } from '../../src/lib/auth/crypto';
const origin = 'http://localhost:4000',
  password = 'Synthetic-studio-password-only',
  output = resolve(
    process.env.SCOTT_WEBSITE_EVIDENCE_ROOT
      ? process.env.SCOTT_WEBSITE_EVIDENCE_ROOT + '/studio'
      : '../../docs/evidence/phase-22',
  ),
  require = createRequire(import.meta.url);
test('website roles, settings, announcements, confidential inquiries, audit and password sessions', async ({
  page,
  browser,
  request,
}) => {
  await mkdir(output, { recursive: true });
  const db = await mongoose.createConnection(process.env.SCOTT_WEBSITE_TEST_URI!).asPromise();
  const adminId = new mongoose.Types.ObjectId(),
    editorId = new mongoose.Types.ObjectId(),
    reference = `SC-${randomUUID()}`,
    message = 'PRIVATE synthetic inquiry message, never public.',
    contexts: BrowserContext[] = [];
  const login = async (context: BrowserContext, email: string, pass = password) => {
    const response = await context.request.post(`${origin}/api/auth/login`, {
      headers: { Origin: origin },
      data: { email, password: pass },
    });
    expect(response.status()).toBe(200);
  };
  await db.collection('editorialusers').insertMany([
    {
      _id: adminId,
      email: 'studio-admin@example.test',
      displayName: 'Synthetic Studio admin',
      role: 'WebsiteAdmin',
      enabled: true,
      passwordHash: await hashPassword(password),
    },
    {
      _id: editorId,
      email: 'studio-editor@example.test',
      displayName: 'Synthetic Studio editor',
      role: 'WebsiteEditor',
      enabled: true,
      inquiryAccess: true,
      passwordHash: await hashPassword(password),
    },
  ]);
  await db.collection('contactinquiries').insertOne({
    reference,
    name: 'Synthetic sender',
    email: 'synthetic-sender@example.test',
    message,
    subject: 'Synthetic website inquiry',
    status: 'received',
    createdAt: new Date(),
    updatedAt: new Date(),
    reviewVersion: 0,
  });
  try {
    for (const path of [
      '/api/editor/settings?key=publicContact',
      '/api/editor/inquiries',
      '/api/editor/activity',
      '/api/editor/website/notices',
      '/api/editor/news',
      '/api/editor/programs',
      '/api/editor/gallery/albums',
    ]) {
      expect((await request.get(path)).status(), path).toBe(401);
    }
    for (const path of [
      '/studio/settings',
      '/studio/inquiries',
      '/studio/activity',
      '/studio/notices',
      '/studio/account',
    ]) {
      await page.goto(path);
      await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    }
    await login(page.context(), 'studio-admin@example.test');
    await page.goto('/studio');
    await expect(page.locator('main')).toContainText('WebsiteAdmin');
    await expect(page.locator('head meta[name=robots]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('.studio-metrics')).toContainText('FAQs');
    expect((await page.context().request.get('/api/editor/inquiries')).status()).toBe(403);
    await expect(page.locator('header a[href="/studio"]')).toHaveCount(0);
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({ path: `${output}/studio-${width}.png`, fullPage: true });
    }
    const editor = await browser.newContext();
    contexts.push(editor);
    await login(editor, 'studio-editor@example.test');
    expect((await editor.request.get(`${origin}/api/editor/activity`)).status()).toBe(403);
    const payload = {
      key: 'publicContact',
      version: -1,
      action: 'save-draft',
      value: {
        address: 'Synthetic local test address',
        email: 'studio-contact@example.test',
        officeHours: [],
        socials: [],
      },
      sourceReference: 'PRIVATE synthetic source',
      confirmAccuracy: false,
      expiresAt: null,
    };
    const response = await editor.request.patch(`${origin}/api/editor/settings`, {
      headers: { Origin: origin },
      data: payload,
    });
    expect(response.status()).toBe(200);
    const draft = (await response.json()).data;
    expect(
      (
        await editor.request.patch(`${origin}/api/editor/settings`, {
          headers: { Origin: origin },
          data: { ...payload, version: draft.version, action: 'publish', confirmAccuracy: true },
        })
      ).status(),
    ).toBe(403);
    await page.goto('/studio/settings');
    await page.getByRole('button', { name: 'Load settings', exact: true }).click();
    await expect(page.getByLabel('address', { exact: true })).toHaveValue(
      'Synthetic local test address',
    );
    await page.getByLabel('I confirm genuine current institutional facts.').check();
    await page.getByRole('button', { name: 'Approve settings', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Settings save state' })).toContainText(
      'Saved published',
    );
    await page.goto('/contact');
    await expect(page.locator('main')).toContainText('studio-contact@example.test');
    await page.goto('/studio/settings');
    await page.getByRole('button', { name: 'Load settings', exact: true }).click();
    await page.getByRole('button', { name: 'Save settings draft', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Settings save state' })).toContainText(
      'Saved draft',
    );
    await page.goto('/contact');
    await expect(page.locator('main')).not.toContainText('studio-contact@example.test');
    await page.goto('/studio/notices');
    await page
      .getByLabel('Announcement title', { exact: true })
      .fill('Synthetic studio announcement');
    await expect(
      page.getByText('Unsaved changes · Save before leaving this editor.'),
    ).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Editorial tools' })
      .getByRole('link', { name: 'Overview', exact: true })
      .click();
    const leave = page.getByRole('alertdialog', { name: 'Leave unsaved changes?' });
    await expect(leave).toBeVisible();
    await expect(leave.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab');
      expect(await leave.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      const modalBox = await leave.boundingBox();
      expect(modalBox?.x).toBeGreaterThan(12);
      expect(modalBox?.y).toBeGreaterThan(20);
      expect(Math.abs(modalBox!.x + modalBox!.width / 2 - width / 2)).toBeLessThan(16);
      await page.screenshot({
        path: `${output}/unsaved-confirmation-${width}.png`,
        fullPage: true,
        caret: 'initial',
      });
    }
    await page.keyboard.press('Escape');
    await expect(leave).not.toBeVisible();
    await page
      .getByRole('navigation', { name: 'Editorial tools' })
      .getByRole('link', { name: 'Overview', exact: true })
      .click();
    await leave.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page.getByLabel('Announcement title', { exact: true })).toHaveValue(
      'Synthetic studio announcement',
    );
    await page
      .getByLabel('Announcement key', { exact: true })
      .fill('synthetic-studio-announcement');
    await page
      .getByLabel('Announcement text', { exact: true })
      .fill('Synthetic local announcement for the studio browser check.');
    await page
      .getByLabel('Private source / management approval reference')
      .fill('PRIVATE synthetic approval');
    await page
      .getByLabel('Publication instant (ISO with timezone)')
      .fill(new Date(Date.now() - 60000).toISOString());
    await page.getByLabel('Synthetic / development only (cannot publish)').uncheck();
    await page.getByRole('button', { name: 'Create draft', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Save state' })).toContainText(
      'Saved draft',
    );
    await page.getByLabel('I confirm current institutional accuracy and approval.').check();
    await page.getByRole('button', { name: 'Approve and publish', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Save state' })).toContainText(
      'Saved published',
    );
    await page.goto('/');
    await expect(page.getByText('Synthetic studio announcement', { exact: true })).toBeVisible();
    await page.goto('/studio/notices');
    await page.getByRole('button', { name: 'Find records', exact: true }).click();
    await page.getByRole('button', { name: /Synthetic studio announcement · published/ }).click();
    await page.getByRole('button', { name: 'Archive record', exact: true }).click();
    await page
      .getByRole('alertdialog', { name: 'Archive this record?' })
      .getByRole('button', { name: 'Archive', exact: true })
      .click();
    await expect(page.getByRole('status').filter({ hasText: 'Save state' })).toContainText(
      'Saved archived',
    );
    await page.goto('/');
    await expect(page.getByText('Synthetic studio announcement', { exact: true })).toHaveCount(0);
    const ep = await editor.newPage();
    await ep.goto(`${origin}/studio/inquiries`);
    await ep.getByRole('button', { name: 'Load inquiries', exact: true }).click();
    await ep.getByRole('button', { name: new RegExp(reference) }).click();
    await expect(ep.getByText(message, { exact: true })).toBeVisible();
    await ep.getByLabel('Review status', { exact: true }).selectOption('in-review');
    await ep.getByLabel('Internal inquiry note').fill('PRIVATE synthetic internal review note');
    await ep.getByRole('button', { name: 'Save inquiry review', exact: true }).click();
    await expect(
      ep.getByText('PRIVATE synthetic internal review note', { exact: true }),
    ).toBeVisible();
    expect(
      await db
        .collection('privateaccessaudits')
        .countDocuments({ reference, action: 'inquiry-detail-read' }),
    ).toBeGreaterThan(0);
    await db
      .collection('editorialusers')
      .updateOne({ _id: editorId }, { $set: { inquiryAccess: false } });
    expect(
      (await editor.request.get(`${origin}/api/editor/inquiries?reference=${reference}`)).status(),
    ).toBe(403);
    await page.goto('/studio/settings');
    await page.getByRole('button', { name: 'Load settings', exact: true }).click();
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
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({ path: `${output}/settings-${width}.png`, fullPage: true });
    }
    const activity = await (await page.context().request.get('/api/editor/activity')).json();
    expect(activity.success).toBe(true);
    expect(activity.data.items.length).toBeGreaterThan(0);
    expect(JSON.stringify(activity)).not.toContain(message);
    expect(JSON.stringify(activity)).not.toContain(password);
    const second = await browser.newContext();
    contexts.push(second);
    await login(second, 'studio-admin@example.test');
    await page.goto('/studio/account');
    await page.getByLabel('Current password', { exact: true }).fill('Wrong-synthetic-password');
    await page
      .getByLabel('New password (at least 14 characters)')
      .fill('Changed-synthetic-password-only');
    await page.getByRole('button', { name: 'Update password and sign out' }).click();
    await expect(page.locator('main').getByRole('alert')).toContainText('Password not updated');
    await page.getByLabel('Current password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Update password and sign out' }).click();
    await expect(page.getByRole('status')).toContainText('All editorial sessions have expired');
    expect((await second.request.get(`${origin}/api/editor/activity`)).status()).toBe(401);
    // A stale session remains rejected even if TTL/expiry cleanup has not run.
    await db
      .collection('editorialsessions')
      .updateMany({ userId: adminId }, { $set: { expiresAt: new Date(Date.now() + 60000) } });
    expect((await second.request.get(`${origin}/api/editor/activity`)).status()).toBe(401);
    const old = await second.request.post(`${origin}/api/auth/login`, {
      headers: { Origin: origin },
      data: { email: 'studio-admin@example.test', password },
    });
    expect(old.status()).toBe(401);
    await login(second, 'studio-admin@example.test', 'Changed-synthetic-password-only');
    expect((await second.request.get(`${origin}/api/editor/activity`)).status()).toBe(200);
  } finally {
    await db
      .collection('editorialusers')
      .updateMany(
        { _id: { $in: [adminId, editorId] } },
        { $set: { enabled: false, inquiryAccess: false } },
      );
    await db
      .collection('editorialsessions')
      .updateMany({ userId: { $in: [adminId, editorId] } }, { $set: { expiresAt: new Date() } });
    await Promise.all(contexts.map((c) => c.close()));
    await db.close();
  }
});
