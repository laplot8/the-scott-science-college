import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';
test('final production homepage and refreshed visitor copy render with real approved images', async ({
  page,
}) => {
  for (const path of ['/', '/gallery', '/faq']) {
    const response = await page.goto('http://localhost:4200' + path, { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);
    for (const image of await page.locator('img').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect(image).toHaveJSProperty('complete', true);
      await expect(image).not.toHaveJSProperty('naturalWidth', 0);
    }
    await expect(
      page.getByText('republished with project-owner permission', { exact: false }),
    ).toHaveCount(0);
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 950 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: resolve(
          '../../docs/evidence/source-migration',
          `production-${path.replaceAll('/', '_')}-${width}.png`,
        ),
        fullPage: true,
      });
      if (path === '/' && width === 1440)
        await page.screenshot({
          path: resolve('../../docs/evidence/source-migration/home-preview.png'),
        });
    }
  }
});
