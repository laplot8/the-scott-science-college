import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const output = resolve('../../docs/evidence/source-migration');
const catalogue = JSON.parse(
  await readFile(resolve('../../content/migration/catalogue.json'), 'utf8'),
) as { programs: { slug: string; title: string }[] };
const routes = [
  '/',
  '/about',
  '/academics',
  '/faculty',
  '/gallery',
  '/gallery/scott-farewell',
  '/gallery/scott-learning',
  '/contact',
  '/faq',
  '/admissions',
  '/careers',
  ...catalogue.programs.map((v) => '/academics?q=' + encodeURIComponent(v.title)),
];
test('migrated public pages render their approved content and real image bytes accessibly', async ({
  page,
}, testInfo) => {
  await mkdir(output, { recursive: true });
  const brokenImages: string[] = [];
  const unexpected: string[] = [];
  page.on('response', (response) => {
    if (response.url().startsWith('http://localhost:3000') && response.status() >= 400)
      unexpected.push(`${response.status()} ${response.url()}`);
  });
  for (const route of routes) {
    const response = await page.goto(route, { waitUntil: 'networkidle' });
    expect(response?.status(), route).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    for (const image of await page.locator('img').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect(image).toHaveJSProperty('complete', true);
      await expect(image).not.toHaveJSProperty('naturalWidth', 0);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const a11y = await page.evaluate(async () =>
      window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
      }),
    );
    expect(a11y.violations, route).toEqual([]);
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 950 });
      await page.locator('footer').scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect
        .poll(async () =>
          page.evaluate(() =>
            [...document.images]
              .filter((image) => !image.complete || image.naturalWidth === 0)
              .map((image) => image.getAttribute('src')),
          ),
        )
        .toEqual([]);
      await page.screenshot({
        path: resolve(
          output,
          `${testInfo.project.name}-${route.replaceAll('/', '_') || 'home'}-${width}.png`,
        ),
        fullPage: true,
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        route + ' ' + width,
      ).toBe(true);
      const failed = await page.evaluate(() =>
        [...document.images]
          .filter((i) => i.complete && i.naturalWidth === 0)
          .map((i) => i.getAttribute('src') || ''),
      );
      brokenImages.push(...failed.map((src) => route + ' ' + src));
    }
  }
  expect(brokenImages).toEqual([]);
  expect(unexpected).toEqual([]);
  await page.goto('/');
  await expect(page.locator('.brand-logo').first()).toBeVisible();
  await expect(page.getByText('Meet the people behind the college.')).toBeVisible();
  await page.goto('/academics');
  await expect(page.getByText('F.Sc. Pre-Medical', { exact: true })).toBeVisible();
  await expect(page.getByText('BS English', { exact: true })).toHaveCount(0);
  await page.goto('/contact');
  await expect(page.locator('a[href="tel:+92556798418"]').first()).toBeVisible();
  await expect(page.locator('a[href="mailto:scottsc.grw@gmail.com"]').first()).toBeVisible();
});
test('gallery navigation, current content counts and held assets preserve the release boundaries', async ({
  page,
  request,
}) => {
  const programs = await (await request.get('/api/programs?limit=24')).json();
  expect(programs.success).toBe(true);
  expect(programs.data.total).toBe(12);
  const faculty = await (await request.get('/api/faculty?limit=24')).json();
  expect(faculty.success).toBe(true);
  expect(faculty.data.total).toBe(29);
  const gallery = await (await request.get('/api/gallery?limit=24')).json();
  expect(gallery.success).toBe(true);
  expect(gallery.data.total).toBe(17);
  await page.goto('/gallery/scott-farewell');
  const photo = page.getByRole('button', { name: /view|open/i }).first();
  await photo.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  const withheld = await page.goto('/academics/bs-english');
  expect(withheld?.status()).toBe(404);
  await expect(page.locator('main h1')).toHaveCount(1);
  await page.goto('/admissions/apply');
  await expect(page.getByRole('textbox', { name: /student name/i })).toHaveCount(0);
  await page.goto('/about');
  await expect(page.getByText('10+', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Established 2020')).toHaveCount(0);
});
