import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const output = resolve('../../docs/evidence/card-consistency');

test('public card collections use equal grid cells, consistent spacing and cover crops at five widths', async ({
  page,
}, testInfo) => {
  await mkdir(output, { recursive: true });
  for (const route of ['/', '/about', '/academics', '/gallery']) {
    await page.goto(route, { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toHaveCount(1);
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 950 });
      for (const image of await page.locator('.card-media img').all()) {
        await image.scrollIntoViewIfNeeded();
        await expect(image).toHaveJSProperty('complete', true);
        await expect(image).not.toHaveJSProperty('naturalWidth', 0);
      }
      const collections = await page
        .locator('.grid-3, .academic-grid, .gallery-grid')
        .evaluateAll((grids) =>
          grids
            .map((grid) =>
              [...grid.children]
                .filter((child) =>
                  child.matches(
                    '.editorial-card, .academic-card, .leadership-profile, .feature-card, li',
                  ),
                )
                .map((child) => {
                  const card = child.matches('li') ? child.querySelector('figure')! : child;
                  const content =
                    card.querySelector('.card-content, .academic-card-content, figcaption') ?? card;
                  const rect = card.getBoundingClientRect();
                  return {
                    width: rect.width,
                    height: rect.height,
                    radius: getComputedStyle(card).borderRadius,
                    padding: getComputedStyle(content).padding,
                    media: [...card.querySelectorAll('.card-media')].map(
                      (el) => el.getBoundingClientRect().height,
                    ),
                    fits: card.scrollHeight <= card.clientHeight + 1,
                  };
                }),
            )
            .filter((cards) => cards.length > 0),
        );
      expect(collections.length, route).toBeGreaterThan(0);
      for (const cards of collections) {
        expect(new Set(cards.map((card) => Math.round(card.width))).size, route).toBe(1);
        expect(new Set(cards.map((card) => Math.round(card.height))).size, route).toBe(1);
        for (const card of cards) {
          expect(card.radius).toBe('8px');
          expect(card.padding).toBe(width < 768 ? '24px' : '28px');
          expect(card.fits).toBe(true);
          for (const height of card.media) expect(height).toBe(280);
        }
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        route,
      ).toBe(true);
      for (const img of await page.locator('.card-media .image-wrapper img').all())
        expect(await img.evaluate((el) => getComputedStyle(el).objectFit)).toBe('cover');
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: resolve(
          output,
          `${testInfo.project.name}-${route.replaceAll('/', '') || 'home'}-${width}.png`,
        ),
        fullPage: true,
      });
    }
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const a11y = await page.evaluate(() =>
      window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
      }),
    );
    expect(a11y.violations, route).toEqual([]);
  }
  // The gallery thumbnails crop consistently; opening one still shows the complete image.
  await page
    .getByRole('button', { name: /Open photograph:/ })
    .first()
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('all default media states share a fixed frame and the generic avatar remains clearly labeled', async ({
  page,
}, testInfo) => {
  await page.goto('/design-system', { waitUntil: 'networkidle' });
  const examples = page.getByRole('region', { name: 'Card image states' });
  await expect(examples.locator('.card-media-placeholder')).toHaveCount(4);
  await expect(
    examples.getByRole('img', { name: 'Default profile image: Example person' }),
  ).toBeVisible();
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 950 });
    const frames = await examples
      .locator('.card-media')
      .evaluateAll((elements) => elements.map((el) => el.getBoundingClientRect().height));
    expect(frames).toEqual([280, 280, 280, 280, 280]);
  }
  await examples.screenshot({
    path: resolve(output, `${testInfo.project.name}-default-states.png`),
  });
});
