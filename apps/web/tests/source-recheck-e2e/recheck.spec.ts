import { test, expect } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const output = resolve('../../docs/evidence/source-recheck');
const catalogue = JSON.parse(
  await readFile(resolve('../../content/migration/catalogue.json'), 'utf8'),
) as { programs: { title: string; slug: string }[] };
const routes = [
  '/',
  '/about',
  '/academics',
  '/admissions',
  '/faculty',
  '/gallery',
  '/contact',
  '/faq',
  '/careers',
  '/news',
  '/privacy',
  '/terms',
  '/report-a-problem',
  '/admissions/apply',
  '/admissions/track',
];

test('the whole public website remains accessible and responsive with loaded source images', async ({
  page,
}, testInfo) => {
  await mkdir(output, { recursive: true });
  for (const route of routes) {
    const response = await page.goto(route, { waitUntil: 'networkidle' });
    expect(response?.status(), route).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('a[href^="/academics/"]')).toHaveCount(0);
    for (const image of await page.locator('img').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect(image).toHaveJSProperty('complete', true);
      await expect(image).not.toHaveJSProperty('naturalWidth', 0);
    }
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const violations = await page.evaluate(
      async () =>
        (
          await window.axe.run(document, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
          })
        ).violations,
    );
    expect(violations, route).toEqual([]);
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 950 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `${route} ${width}`,
      ).toBe(true);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: resolve(
          output,
          `${testInfo.project.name}-${route.replaceAll('/', '_') || 'home'}-${width}.png`,
        ),
        fullPage: true,
      });
    }
  }
});

test('programs are brief, image-free, searchable and old course links lead to the listing', async ({
  page,
  request,
}, testInfo) => {
  const { data } = await (await request.get('/api/programs?limit=24')).json();
  expect(data.total).toBe(12);
  expect(data.items.map((p: { slug: string }) => p.slug).sort()).toEqual(
    catalogue.programs.map((p) => p.slug).sort(),
  );
  for (const item of data.items) {
    expect(Object.keys(item).sort()).toEqual(['category', 'slug', 'summary', 'title']);
    expect(item.summary.length).toBeLessThanOrEqual(180);
    const response = await request.get(`/academics/${item.slug}`, { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(new URL(response.headers().location, 'http://localhost:3000').pathname).toBe(
      '/academics',
    );
  }
  expect((await request.get('/academics/bs-english')).status()).toBe(404);
  await page.goto('/academics?limit=24');
  await expect(page.locator('.academic-card')).toHaveCount(12);
  await expect(
    page.locator(
      '.academic-card img, .academic-card .card-media, .academic-card dl, .academic-card details',
    ),
  ).toHaveCount(0);
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 950 });
    const cards = await page.locator('.academic-card').evaluateAll((elements) =>
      elements.map((el) => {
        const box = el.getBoundingClientRect();
        return {
          width: Math.round(box.width),
          height: Math.round(box.height),
          fits: el.scrollHeight <= el.clientHeight + 1,
        };
      }),
    );
    expect(new Set(cards.map((c) => c.width)).size).toBe(1);
    expect(new Set(cards.map((c) => c.height)).size).toBe(1);
    expect(cards.every((c) => c.fits)).toBe(true);
  }
  await page
    .locator('#ics')
    .getByRole('link', { name: /Ask about this program/ })
    .click();
  await expect(page).toHaveURL(/contact\?program=ics#inquiry$/);
  await expect(page.getByLabel('Subject (optional)')).toHaveValue('Admissions inquiry: ICS');
  await page.goto('/academics');
  await page.getByRole('searchbox', { name: 'Search programs' }).fill('Zoology');
  await expect(page).toHaveURL(/q=Zoology/);
  await expect(page.locator('.academic-card h3')).toHaveText('BS Zoology');
  await page.getByRole('link', { name: 'Clear filters', exact: true }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await page
    .getByRole('navigation', { name: 'Program categories' })
    .getByRole('link', { name: 'Undergraduate', exact: true })
    .click();
  await expect(page.locator('.academic-card')).toHaveCount(6);
  await page.goto('/academics?limit=24');
  await page.setViewportSize({ width: 1440, height: 950 });
  await page
    .locator('.academic-grid')
    .screenshot({ path: resolve(output, `${testInfo.project.name}-short-program-cards.png`) });
});

test('the newly reviewed community photo, laboratory scene and branded artwork appear in their correct contexts', async ({
  page,
  request,
}, testInfo) => {
  await page.goto('/about');
  await expect(page.locator('.source-laboratory img')).toBeVisible();
  await expect(page.locator('.source-community img')).toBeVisible();
  await page.goto('/admissions');
  await expect(page.locator('.source-promotion img')).toBeVisible();
  await page
    .locator('.source-promotion')
    .screenshot({ path: resolve(output, `${testInfo.project.name}-scott-artwork.png`) });
  const { data } = await (await request.get('/api/gallery?limit=24')).json();
  expect(data.total).toBe(17);
  expect(
    data.items.some((photo: { title: string }) => photo.title === 'The Scott college community'),
  ).toBe(true);
  await page.goto('/gallery');
  await page
    .getByRole('button', { name: /Open photograph:/ })
    .first()
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});
