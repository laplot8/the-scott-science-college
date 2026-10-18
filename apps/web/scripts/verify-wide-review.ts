import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const origin = process.env.SCOTT_REDESIGN_ORIGIN ?? 'http://127.0.0.1:4500';
if (!['127.0.0.1', 'localhost'].includes(new URL(origin).hostname))
  throw new Error('Wide review is local only.');
const output = resolve('../../docs/evidence/master-03/wide');
await mkdir(output, { recursive: true });
const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors: string[] = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
const results = [];
try {
  for (const route of [
    '/',
    '/about',
    '/academics',
    '/gallery',
    '/faculty',
    '/contact',
    '/studio',
  ]) {
    const response = await page.goto(origin + route);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let top = 0; top < height; top += 850) {
      await page.evaluate((y) => window.scrollTo(0, y), top);
      await page.waitForTimeout(60);
    }
    await page.waitForFunction(() =>
      [...document.images]
        .filter((image) => !image.closest('dialog:not([open])'))
        .every((image) => image.complete && image.naturalWidth > 0),
    );
    await page.evaluate(() => window.scrollTo(0, 0));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    const headings = await page.locator('main h1').count();
    if (response?.status() !== 200 || overflow || headings !== 1)
      throw new Error(`Wide layout failed for ${route}.`);
    const path = `${route.replaceAll('/', '_') || 'home'}-1920.png`;
    await page.screenshot({ path: resolve(output, path), fullPage: true });
    results.push({
      route,
      status: response.status(),
      width: 1920,
      overflow,
      headings,
      screenshot: path,
    });
  }
  await writeFile(
    resolve(output, 'results.json'),
    JSON.stringify({ results, errors }, null, 2) + '\n',
  );
  if (errors.length) throw new Error('Wide review logged unexpected browser errors.');
  console.log(
    JSON.stringify({ routes: results.length, width: 1920, browserErrors: errors.length }),
  );
} finally {
  await browser.close();
}
