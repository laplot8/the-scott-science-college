import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
test('production withholds unapproved policies, protects studio data and omits private sitemap routes', async ({
  page,
  request,
}) => {
  const output = resolve(
    process.env.SCOTT_PRIVATE_PRODUCTION_EVIDENCE_DIR ?? '../../docs/evidence/phase-22/production',
  );
  await mkdir(output, { recursive: true });
  for (const kind of ['privacy', 'terms']) {
    await page.goto(`/${kind}`);
    await expect(page.locator('main')).toContainText('awaiting institutional approval');
    await expect(page.locator('.legal-body')).toHaveCount(0);
    await expect(page.getByLabel('Draft policy notice')).toHaveCount(0);
    await expect(page.locator('head meta[name=robots]')).toHaveAttribute('content', /noindex/);
    await page.screenshot({ path: `${output}/${kind}-pending.png`, fullPage: true });
  }
  await page.goto('/faq');
  await expect(page.locator('main')).toContainText('Answers are being reviewed');
  for (const path of [
    '/api/editor/settings?key=publicContact',
    '/api/editor/website/faqs',
    '/api/editor/website/privacy',
    '/api/editor/website/terms',
    '/api/editor/website/notices',
    '/api/editor/activity',
    '/api/editor/inquiries',
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(401);
    expect(response.headers()['cache-control']).toContain('no-store');
  }
  await page.goto('/studio');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  await expect(page.locator('head meta[name=robots]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('header a[href="/studio"]')).toHaveCount(0);
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).not.toContain('/studio');
  expect(sitemap).not.toContain('/privacy</loc>');
  expect(sitemap).not.toContain('/terms</loc>');
});
