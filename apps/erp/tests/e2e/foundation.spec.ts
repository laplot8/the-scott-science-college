import { test, expect } from '@playwright/test';
test('independent ERP readiness, privacy headers and true missing page', async ({ request }) => {
  const ready = await request.get('/api/health');
  expect(ready.status()).toBe(200);
  expect(await ready.json()).toEqual({ ok: true, service: 'erp', readiness: 'ready' });
  expect(ready.headers()['x-robots-tag']).toContain('noindex');
  expect(ready.headers()['cache-control']).toContain('no-store');
  expect((await request.get('/page-that-does-not-exist')).status()).toBe(404);
});
test('accessible local shell fits required viewports', async ({ page }) => {
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `../../docs/evidence/erp/phase01/shell-${width}.png`,
      fullPage: true,
    });
  }
});
