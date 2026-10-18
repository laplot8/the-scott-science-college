import { createRequire } from 'node:module';
import { mkdir, writeFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';
const require = createRequire(resolve('apps/web/package.json'));
const { chromium } = require('@playwright/test');
const stage = process.env.UX_STAGE ?? 'before';
const origin = process.env.UX_ORIGIN ?? 'http://127.0.0.1:4500';
if (!['before', 'after'].includes(stage) || new URL(origin).hostname !== '127.0.0.1')
  throw new Error('Use a local review and an explicit evidence stage.');
const label = process.env.UX_CAPTURE_LABEL ?? stage;
if (!/^[a-z0-9-]+$/.test(label)) throw new Error('Use a simple evidence label.');
const out = resolve('docs/evidence/ux-refinement', label);
await mkdir(out, { recursive: true });
try {
  await access(resolve(out, 'browser-metrics.json'));
  throw new Error('Preserve completed evidence: choose a new UX_CAPTURE_LABEL.');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const browser = await chromium.launch({ channel: 'msedge' });
const context = await browser.newContext();
await context.addInitScript(() => {
  window.uxMetrics = { lcp: 0, cls: 0 };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) window.uxMetrics.lcp = entry.startTime;
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries())
      if (!entry.hadRecentInput) window.uxMetrics.cls += entry.value;
  }).observe({ type: 'layout-shift', buffered: true });
});
const page = await context.newPage();
const results = [];
for (const width of [390, 768, 1440]) {
  await page.setViewportSize({ width, height: 960 });
  for (const route of ['/', '/academics', '/gallery', '/contact']) {
    await page.goto(origin + route, { waitUntil: 'networkidle' });
    await page.locator('main h1').waitFor();
    const name = route === '/' ? 'home' : route.slice(1);
    if (stage === 'after')
      await page.screenshot({ path: resolve(out, `${name}-${width}-viewport.png`) });
    await page.screenshot({ path: resolve(out, `${name}-${width}.png`), fullPage: true });
    results.push(
      await page.evaluate(
        ({ route, width }) => ({
          route,
          width,
          ...window.uxMetrics,
          h1Top: document.querySelector('main h1').getBoundingClientRect().top,
          overflow: document.documentElement.scrollWidth > innerWidth,
          footerGap:
            document.documentElement.scrollHeight -
            (document.querySelector('footer').getBoundingClientRect().bottom + scrollY),
          images: [...document.querySelectorAll('main img')].map((img) => ({
            loaded: img.complete && img.naturalWidth > 0,
            loading: img.loading,
            priority: img.fetchPriority,
            top: img.getBoundingClientRect().top,
          })),
          transfers: performance
            .getEntriesByType('resource')
            .reduce((sum, r) => sum + r.transferSize, 0),
        }),
        { route, width },
      ),
    );
    if (stage === 'after' && route === '/' && [390, 1440].includes(width)) {
      const carousel = page.getByRole('region', { name: 'Explore Scott', exact: true });
      for (const index of [2, 3]) {
        await carousel.getByRole('button', { name: 'Next slide' }).click();
        await carousel.locator('.campus-slide[data-active] img').waitFor();
        await page.waitForFunction(() => {
          const slide = document.querySelector('.campus-slide[data-active]');
          const image = slide?.querySelector('img');
          return (
            slide &&
            getComputedStyle(slide).opacity === '1' &&
            image?.complete &&
            image.naturalWidth > 0
          );
        });
        await page.screenshot({ path: resolve(out, `home-slide-${index}-${width}.png`) });
      }
    }
  }
}
await writeFile(
  resolve(out, 'browser-metrics.json'),
  JSON.stringify({ origin, stage, recordedAt: new Date().toISOString(), results }, null, 2),
);
await browser.close();
console.log(`${stage}: ${results.length} page/viewport captures and browser metrics saved.`);
