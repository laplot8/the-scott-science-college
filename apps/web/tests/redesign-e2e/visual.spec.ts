import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const baseline = process.env.SCOTT_REDESIGN_BASELINE === '1';
const stage = baseline ? 'before' : 'after';
const origin = process.env.SCOTT_REDESIGN_ORIGIN ?? 'http://127.0.0.1:3000';
const output = resolve(
  `${process.env.SCOTT_REDESIGN_EVIDENCE_ROOT ?? '../../docs/evidence/redesign'}/${stage}`,
);
const routes = [
  '/',
  '/about',
  '/academics',
  '/news',
  '/gallery',
  '/gallery/scott-farewell',
  '/gallery/scott-learning',
  '/gallery/scott-college-life',
  '/gallery/scott-campus',
  '/gallery/scott-welcome',
  '/contact',
  '/portal',
  '/admissions',
  '/admissions/apply',
  '/admissions/track',
  '/faculty',
  '/careers',
  '/report-a-problem',
  '/report-a-problem/follow-up',
  '/faq',
  '/privacy',
  '/terms',
  '/studio',
  '/not-a-scott-page',
];

for (const route of routes)
  test(`responsive visual and accessibility review: ${route}`, async ({ page }, info) => {
    await mkdir(output, { recursive: true });
    const observations = [];
    const errors: string[] = [];
    const failedRequests: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (response) => {
      const url = new URL(response.url());
      if (url.origin !== origin || response.status() < 400) return;
      // These private screens intentionally probe for an existing verified session.
      if (
        response.status() === 401 &&
        ['/api/admissions/tracking/status', '/api/support/status'].includes(url.pathname)
      )
        return;
      if (
        response.status() === 404 &&
        ['/not-a-scott-page', '/gallery/scott-campus'].includes(url.pathname)
      )
        return;
      failedRequests.push(`${response.status()} ${url.pathname}`);
    });
    console.log(`${stage}: ${route}`);
    const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main h1')).toHaveCount(1);
    await page.locator('.site-footer').scrollIntoViewIfNeeded();
    // Load lazy media, and finish one-time entrances before full-page evidence.
    for (const image of await page.locator('main img').filter({ visible: true }).all())
      await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.images]
            .filter((i) => !i.closest('dialog:not([open])'))
            .every((i) => i.complete && i.naturalWidth > 0),
        ),
      )
      .toBe(true);
    if (!baseline) {
      expect(response?.status()).toBe(
        ['/not-a-scott-page', '/gallery/scott-campus'].includes(route) ? 404 : 200,
      );
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    }
    for (const width of [360, 390, 768, 1024, 1440]) {
      console.log(`${route}: ${width}`);
      await page.setViewportSize({ width, height: 960 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: resolve(output, `${info.project.name}-${route.replaceAll('/', '_')}-${width}.png`),
        fullPage: true,
        caret: 'initial',
        animations: 'disabled',
      });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      );
      observations.push({ route, width, status: response?.status(), overflow });
      if (!baseline) expect(overflow, `${route} at ${width}`).toBe(false);
      if (!baseline && [390, 1440].includes(width)) {
        const result = await page.evaluate(async () =>
          window.axe.run(document, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
          }),
        );
        expect(result.violations, route).toEqual([]);
      }
    }
    await writeFile(
      resolve(output, `${info.project.name}-${route.replaceAll('/', '_')}-observations.json`),
      JSON.stringify({ observations, errors, failedRequests }, null, 2),
    );
    if (!baseline) {
      expect(errors).toEqual([]);
      expect(failedRequests).toEqual([]);
    }
  });
