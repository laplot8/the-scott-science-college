import { test, expect } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { signInDemo, type DemoLogin } from './helpers';
const fixtures = () =>
  (
    JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8')) as {
      dashboard: Record<string, DemoLogin>;
    }
  ).dashboard;
for (const role of ['Student', 'Teacher', 'Clerk', 'Principal', 'Staff'])
  test(`${role} dashboard has real sources, URL filters and direct-route authorization`, async ({
    page,
  }) => {
    await signInDemo(page, fixtures()[role]);
    await expect(
      page.getByRole('heading', { name: `${role} overview`, exact: true }),
    ).toBeVisible();
    await page.getByLabel('From local date', { exact: true }).fill('2026-10-01');
    await page.getByLabel('Through local date', { exact: true }).fill('2026-10-21');
    await page.getByRole('button', { name: 'Apply overview filters' }).click();
    await expect(page).toHaveURL(/from=2026-10-01/);
    await expect(
      page.getByRole('heading', { name: `${role} overview`, exact: true }),
    ).toBeVisible();
    const response = await page.request.get(
      `/api/dashboard?role=${role}&from=2026-10-01&to=2026-10-21`,
    );
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toContain('no-store');
    expect((await response.json()).data.role).toBe(role);
    if (role !== 'Principal')
      expect((await page.request.get('/api/dashboard?role=Principal')).status()).toBe(403);
    if (['Teacher', 'Staff'].includes(role)) {
      await page.goto('/fees');
      await expect(
        page.getByRole('heading', { name: 'You do not have access', exact: true }),
      ).toBeVisible();
      expect([403, 404]).toContain((await page.request.get('/api/fees/view')).status());
    }
    if (role === 'Student') {
      await page.goto('/payroll');
      await expect(
        page.getByRole('heading', { name: 'You do not have access', exact: true }),
      ).toBeVisible();
      expect((await page.request.get('/api/payroll/view')).status()).toBe(403);
    }
    if (role === 'Student') {
      await page.goto('/dashboard');
      await expect(
        page.getByRole('heading', { name: 'Student overview', exact: true }),
      ).toBeVisible();
    }
    await page.goto('/dashboard');
    await expect(
      page.getByRole('heading', { name: `${role} overview`, exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Loading authorized sources…', { exact: true })).not.toBeVisible();
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      mkdirSync('../../docs/evidence/erp/phase16', { recursive: true });
      await page.screenshot({
        path: `../../docs/evidence/erp/phase16/${role.toLowerCase()}-${width}.png`,
        fullPage: true,
      });
    }
    const require = createRequire(import.meta.url);
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const serious = await page.evaluate(async () => {
      const result = await (
        window as unknown as { axe: { run: () => Promise<{ violations: { impact: string }[] }> } }
      ).axe.run();
      return result.violations.filter((v) => ['serious', 'critical'].includes(v.impact));
    });
    expect(serious).toEqual([]);
    await page.getByLabel('Search exception label or source ID').focus();
    await page.keyboard.type('Synthetic');
    await expect(page.getByLabel('Search exception label or source ID')).toBeFocused();
  });
