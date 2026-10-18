import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const missing = '/repository-review-missing-page';

test('direct missing routes return 404 with responsive recovery and accessible semantics', async ({
  page,
}, info) => {
  const response = await page.goto(missing);
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page Not Found', exact: true })).toBeVisible();
  await expect(page.locator('main h1')).toHaveCount(1);
  await expect(page.locator('.not-found-code')).toHaveText('404');
  await expect(page.locator('.site-header')).toHaveCount(1);
  await expect(page.locator('footer')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const code = await page
      .locator('.not-found-code')
      .evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(code).toBeGreaterThanOrEqual(112);
    if (width === 390 || width === 1440)
      await page.screenshot({
        path: `../../docs/evidence/repository-04/${info.project.name}-404-${width}.png`,
        fullPage: true,
      });
  }
  await page.addScriptTag({
    content: await readFile(require.resolve('axe-core/axe.min.js'), 'utf8'),
  });
  const violations = await page.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe: {
          run: (target: Element, options: object) => Promise<{ violations: { id: string }[] }>;
        };
      }
    ).axe;
    return (
      await axe.run(document.body, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
      })
    ).violations.map((item) => item.id);
  });
  expect(violations).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(
    await page
      .locator('.not-found-content')
      .evaluate((element) => getComputedStyle(element).animationName),
  ).toBe('none');
  await page.getByRole('link', { name: 'Back to Home', exact: true }).click();
  await expect(page).toHaveURL('/');
});

test('Go Back falls back to home for an external entry and works without JavaScript', async ({
  page,
  browser,
  baseURL,
}) => {
  await page.goto(missing, { referer: 'https://outside.example/' });
  await page.getByRole('link', { name: 'Go Back', exact: true }).click();
  await expect(page).toHaveURL('/');
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const native = await context.newPage();
    expect((await native.goto(missing))?.status()).toBe(404);
    await native.getByRole('link', { name: 'Go Back', exact: true }).click();
    await expect(native).toHaveURL('/');
  } finally {
    await context.close();
  }
});

test('client navigation shows the shared shell and Go Back returns to the internal origin page', async ({
  page,
}) => {
  await page.goto('/about');
  await expect(page.locator('.site-header')).toHaveAttribute('data-enhanced', 'true');
  await page.evaluate((href) => {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = 'Synthetic broken navigation for regression';
    document.querySelector('main')!.append(link);
  }, missing);
  await page.getByRole('link', { name: 'Synthetic broken navigation for regression' }).click();
  await expect(page.getByRole('heading', { name: 'Page Not Found', exact: true })).toBeVisible();
  // Next may remount the root shell when an unmatched route is resolved.
  await expect(page.locator('.site-header')).toHaveCount(1);
  await expect(page.locator('footer')).toHaveCount(1);
  await page.getByRole('link', { name: 'Go Back', exact: true }).click();
  await expect(page).toHaveURL('/about');
});

test('retired academic and legacy routes retain their approved redirects', async ({ request }) => {
  const legacy = await request.get('/index/courses', { maxRedirects: 0 });
  expect(legacy.status()).toBe(308);
  expect(legacy.headers().location).toBe('/academics');
  const academic = await request.get('/academics/f-sc-pre-medical', { maxRedirects: 0 });
  // The retained owner demo has this approved program; a fresh isolated CI database may not.
  expect([308, 404]).toContain(academic.status());
  if (academic.status() === 308) expect(academic.headers().location).toContain('/academics?');
  expect((await request.get('/academics/repository-review-unknown-program')).status()).toBe(404);
});
