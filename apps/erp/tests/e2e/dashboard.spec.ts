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
    const protectedReads: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (
        /^\/api\/(dashboard|fees|payroll|assistant)(\/|$)|^\/api\/reports\/analytics$/.test(
          url.pathname,
        )
      )
        protectedReads.push(url.pathname);
    });
    await signInDemo(page, fixtures()[role]);
    const overviewHeading = () =>
      page.getByRole('heading', {
        name: role === 'Principal' ? 'College activity & follow-up' : 'Activity & follow-up',
        level: 1,
        exact: true,
      });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Welcome,/);
    await expect(page.locator('.home-task-grid a')).toHaveCount(4);
    expect(protectedReads).toEqual([]);
    await page.getByRole('link', { name: 'View activity & follow-up' }).click();
    await expect(overviewHeading()).toBeVisible();
    if (role === 'Principal') await page.locator('.principal-range > summary').click();
    else await page.getByText('Overview dates and filters', { exact: true }).click();
    await page.getByLabel('From local date', { exact: true }).fill('2026-10-01');
    await page.getByLabel('Through local date', { exact: true }).fill('2026-10-21');
    await page.getByRole('button', { name: 'Apply overview filters' }).click();
    await expect(page).toHaveURL(/from=2026-10-01/);
    await expect(overviewHeading()).toBeVisible();
    if (role === 'Principal') {
      await expect(page.getByRole('heading', { name: 'Needs attention' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Attendance breakdown' })).toBeVisible();
      const feeShortcut = page.getByRole('button', {
        name: 'Student fee status',
        exact: true,
      });
      const feeDrawer = page.getByRole('dialog', {
        name: 'Student fee status',
        exact: true,
      });
      const feeSearch = feeDrawer.getByRole('searchbox', {
        name: 'Student name or code',
      });
      await expect(feeSearch).toHaveCount(0);
      await feeShortcut.focus();
      await feeShortcut.press('Enter');
      await expect(feeDrawer).toBeVisible();
      await expect(feeSearch).toBeVisible();
      await expect(feeDrawer.getByRole('button', { name: 'Close fee status' })).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(feeDrawer).not.toBeVisible();
      await expect(feeShortcut).toBeFocused();
      expect(await page.locator('main').innerHTML()).not.toMatch(
        /Finance ·|cashOpening|feesCollected|payrollAccrual|PKR\s/i,
      );
      await expect(
        page.locator('a[href="/fees"],a[href="/payroll"],a[href="/assistant"]'),
      ).toHaveCount(0);
    } else {
      const response = await page.request.get(
        `/api/dashboard?role=${role}&from=2026-10-01&to=2026-10-21`,
      );
      expect(response.status()).toBe(200);
      expect(response.headers()['cache-control']).toContain('no-store');
      expect((await response.json()).data.role).toBe(role);
      expect((await page.request.get('/api/dashboard?role=Principal')).status()).toBe(403);
    }
    if (['Teacher', 'Staff'].includes(role)) {
      await page.goto('/fees');
      await expect(
        page.getByRole('heading', {
          name: 'You do not have access',
          exact: true,
        }),
      ).toBeVisible();
      expect([403, 404]).toContain((await page.request.get('/api/fees/view')).status());
    }
    if (role === 'Student') {
      await page.goto('/payroll');
      await expect(
        page.getByRole('heading', {
          name: 'You do not have access',
          exact: true,
        }),
      ).toBeVisible();
      expect((await page.request.get('/api/payroll/view')).status()).toBe(403);
    }
    if (role === 'Student') {
      await page.goto('/dashboard?overview=1');
      await expect(overviewHeading()).toBeVisible();
    }
    await page.goto('/dashboard?overview=1');
    await expect(overviewHeading()).toBeVisible();
    await expect(page.getByText('Loading authorized sources…', { exact: true })).not.toBeVisible();
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Welcome,/);
    for (const width of [320, 360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      mkdirSync('../../.local/erp/starter-workspace-evidence', { recursive: true });
      await page.screenshot({
        path: `../../.local/erp/starter-workspace-evidence/${role.toLowerCase()}-${width}.png`,
        fullPage: true,
      });
    }
    const require = createRequire(import.meta.url);
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const serious = await page.evaluate(async () => {
      const result = await (
        window as unknown as {
          axe: { run: () => Promise<{ violations: { impact: string }[] }> };
        }
      ).axe.run();
      return result.violations.filter((v) => ['serious', 'critical'].includes(v.impact));
    });
    expect(serious).toEqual([]);
    await page.getByRole('link', { name: 'View activity & follow-up' }).click();
    await expect(overviewHeading()).toBeVisible();
    if (role === 'Principal') {
      const categories = page.getByText('Change review category', {
        exact: true,
      });
      await categories.focus();
      await page.keyboard.press('Enter');
      await page.getByLabel('Review category').selectOption('timetable');
      await expect(page).toHaveURL(/queue=timetable/);
      await expect(page.getByRole('link', { name: 'Open timetable' })).toBeVisible();
      expect(protectedReads).toEqual([]);
    } else {
      const search = page.getByRole('searchbox', { name: 'Search tasks' });
      if (!(await search.isVisible())) {
        await expect(search).toHaveCount(0);
        await page.goto('/dashboard?search=initial');
        await expect(search).toHaveValue('initial');
      }
      await search.fill('');
      await search.focus();
      await page.keyboard.type('Synthetic');
      await expect(search).toBeFocused();
    }
  });
