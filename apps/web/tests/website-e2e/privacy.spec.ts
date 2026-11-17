import { test, expect } from '@playwright/test';
import mongoose from 'mongoose';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { hashPassword } from '../../src/lib/auth/crypto';
const output = resolve(
    process.env.SCOTT_WEBSITE_EVIDENCE_ROOT
      ? process.env.SCOTT_WEBSITE_EVIDENCE_ROOT + '/privacy'
      : '../../docs/evidence/phase-20',
  ),
  require = createRequire(import.meta.url);
test('draft privacy TOC, print, all collection sections, form links and restricted approval', async ({
  page,
  request,
}) => {
  await mkdir(output, { recursive: true });
  const db = await mongoose.createConnection(process.env.SCOTT_WEBSITE_TEST_URI!).asPromise(),
    id = new mongoose.Types.ObjectId();
  await db.collection('editorialusers').insertOne({
    _id: id,
    email: 'privacy-editor@example.test',
    displayName: 'Synthetic privacy reviewer',
    role: 'Admin',
    enabled: true,
    passwordHash: await hashPassword('Synthetic-privacy-password-only'),
  });
  try {
    await page.goto('/privacy');
    await expect(page.getByLabel('Draft policy notice')).toContainText(
      'requires institutional legal review',
    );
    await expect(page.locator('head meta[name=robots]')).toHaveAttribute('content', /noindex/);
    expect(await page.locator('.legal-body section').count()).toBe(14);
    const toc = page.getByRole('navigation', { name: 'On this page' });
    for (const href of await toc
      .locator('a')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')!))) {
      expect(await page.locator(href).count()).toBe(1);
    }
    await toc.getByRole('link', { name: 'Retention and review', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#retention$/);
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => window.scrollTo(0, 0));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({ path: `${output}/privacy-${width}.png`, fullPage: true });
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
    await expect(toc).toBeHidden();
    await expect(page.locator('#retention')).toBeVisible();
    await page.screenshot({ path: `${output}/privacy-print.png`, fullPage: true });
    await page.emulateMedia({ media: 'screen' });
    for (const path of ['/contact', '/report-a-problem']) {
      await page.goto(path);
      await expect(
        page.locator('form').getByRole('link', { name: 'website privacy notice' }),
      ).toHaveAttribute('href', '/privacy');
    }
    await page.goto('/studio');
    await page.getByLabel('Email').fill('privacy-editor@example.test');
    await page.getByLabel('Password').fill('Synthetic-privacy-password-only');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('link', { name: 'Review privacy policy' }).click();
    await page.getByRole('button', { name: 'Create legal draft' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Policy save state' })).toContainText(
      'Saved draft',
    );
    await page.getByLabel('I confirm institutional approval and current accuracy.').check();
    await page.getByRole('button', { name: 'Publish approved policy' }).click();
    await expect(page.locator('main').getByRole('alert')).toContainText(
      'Institutional legal review',
    );
    expect((await request.get('/api/editor/website/privacy')).status()).toBe(401);
  } finally {
    await db.collection('editorialusers').updateOne({ _id: id }, { $set: { enabled: false } });
    await db.close();
  }
});
