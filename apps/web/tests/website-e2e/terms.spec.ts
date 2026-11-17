import { test, expect } from '@playwright/test';
import mongoose from 'mongoose';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { hashPassword } from '../../src/lib/auth/crypto';
const output = resolve(
    process.env.SCOTT_WEBSITE_EVIDENCE_ROOT
      ? process.env.SCOTT_WEBSITE_EVIDENCE_ROOT + '/terms'
      : '../../docs/evidence/phase-21',
  ),
  require = createRequire(import.meta.url);
test('Terms anchors, dates, legal draft labeling, print and recoverable CMS revisions', async ({
  page,
  request,
}) => {
  await mkdir(output, { recursive: true });
  const db = await mongoose.createConnection(process.env.SCOTT_WEBSITE_TEST_URI!).asPromise(),
    id = new mongoose.Types.ObjectId();
  await db.collection('editorialusers').insertOne({
    _id: id,
    email: 'terms-admin@example.test',
    displayName: 'Synthetic Terms reviewer',
    role: 'Admin',
    enabled: true,
    passwordHash: await hashPassword('Synthetic-terms-password-only'),
  });
  try {
    await page.goto('/terms');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Website Terms of Use');
    await expect(page.getByLabel('Draft policy notice')).toBeVisible();
    await expect(page.locator('head meta[name=robots]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('.legal-revision')).not.toContainText('Confirmed effective date');
    expect(await page.locator('.legal-body section').count()).toBe(10);
    for (const href of await page
      .locator('.legal-toc a')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')!)))
      expect(await page.locator(href).count()).toBe(1);
    await page
      .getByRole('navigation', { name: 'On this page' })
      .getByRole('link', { name: 'Responsible use and submissions' })
      .focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#conduct$/);
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => window.scrollTo(0, 0));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({ path: `${output}/terms-${width}.png`, fullPage: true });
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
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.legal-toc')).toBeHidden();
    await page.screenshot({ path: `${output}/terms-print.png`, fullPage: true });
    await page.emulateMedia({ media: 'screen' });
    await page.goto('/studio');
    await page.getByLabel('Email').fill('terms-admin@example.test');
    await page.getByLabel('Password').fill('Synthetic-terms-password-only');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('link', { name: 'Review terms of use' }).click();
    await page.getByRole('button', { name: 'Create legal draft' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Policy save state' })).toContainText(
      'Saved draft',
    );
    await page.getByRole('button', { name: 'Archive policy' }).click();
    await page
      .getByRole('alertdialog', { name: 'Archive this policy?' })
      .getByRole('button', { name: 'Archive', exact: true })
      .click();
    await expect(page.getByRole('status').filter({ hasText: 'Policy save state' })).toContainText(
      'Saved archived',
    );
    await page.getByRole('button', { name: 'Load saved policy and revisions' }).click();
    await page.getByRole('button', { name: 'Recover version 0 as draft' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Policy save state' })).toContainText(
      'Saved draft',
    );
    expect((await request.get('/api/editor/website/terms')).status()).toBe(401);
  } finally {
    await db.collection('editorialusers').updateOne({ _id: id }, { $set: { enabled: false } });
    await db.close();
  }
});
