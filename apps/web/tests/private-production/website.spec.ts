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
    // Next streams async metadata into the browser DOM; HTML-limited crawlers
    // must still receive the same noindex protection in the initial head.
    await expect(page.locator('meta[name=robots]')).toHaveCount(1);
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
    const crawler = await request.get(`/${kind}`, {
      headers: { 'User-Agent': 'facebookexternalhit/1.1' },
    });
    expect(crawler.status()).toBe(200);
    const crawlerNoindex = await page.evaluate(
      (html) => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const tags = doc.head.querySelectorAll<HTMLMetaElement>('meta[name=robots]');
        return tags.length === 1 && /\bnoindex\b/.test(tags[0].content);
      },
      await crawler.text(),
    );
    expect(crawlerNoindex).toBe(true);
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
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  expect((await request.get('/studio')).headers()['x-robots-tag']).toMatch(/\bnoindex\b/);
  await expect(page.locator('header a[href="/studio"]')).toHaveCount(0);
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).not.toContain('/studio');
  expect(sitemap).not.toContain('/privacy</loc>');
  expect(sitemap).not.toContain('/terms</loc>');
});
