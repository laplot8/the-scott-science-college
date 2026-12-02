import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { signInDemo, type DemoLogin } from './helpers';
function fixtures() {
  return JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8')) as {
    dashboard: Record<string, DemoLogin>;
    registry: { admin: DemoLogin; prefix: string };
    fees: { clerk: DemoLogin; prefix: string };
    uiux?: { principal: DemoLogin; admin: DemoLogin; clerk: DemoLogin };
  };
}
test('authenticated navigation has current-page semantics, keyboard mobile disclosure and reduced-motion support', async ({
  page,
}) => {
  const f = fixtures();
  await signInDemo(page, f.uiux?.principal ?? f.dashboard.Principal);
  const nav = page.getByRole('navigation', { name: 'ERP account navigation', exact: true });
  await expect(nav.getByRole('link', { name: 'Home', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(nav.getByRole('link', { name: 'Home', exact: true })).toHaveCSS(
    'transition-duration',
    '0s',
  );
  await page.setViewportSize({ width: 390, height: 900 });
  const menu = page.getByRole('button', { name: 'Open workspace menu', exact: true });
  await expect(nav).not.toBeVisible();
  await menu.focus();
  await menu.press('Enter');
  await expect(nav).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(nav).not.toBeVisible();
  await expect(menu).toBeFocused();
  await menu.press('Enter');
  await nav.getByText('More', { exact: true }).click();
  await nav.getByRole('link', { name: 'Reports', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Reports', level: 1, exact: true })).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'ERP account navigation', exact: true }),
  ).not.toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(
    page
      .getByRole('navigation', { name: 'ERP account navigation', exact: true })
      .getByRole('link', { name: 'Reports', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('registry search debounces actual requests, preserves scroll and restores filters with browser history', async ({
  page,
}) => {
  const f = fixtures().registry,
    term = `DEMO-${f.prefix}-STUDENT-A`;
  await signInDemo(page, f.admin);
  await page.goto('/registry');
  await expect(page.getByText('Loading authorized records…', { exact: true })).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Search', exact: true })).toBeEnabled();
  let searches = 0;
  page.on('request', (request) => {
    const u = new URL(request.url());
    if (u.pathname === '/api/registry/records' && u.searchParams.get('q')) searches++;
  });
  const input = page.getByLabel('Search name or identifier', { exact: true });
  await input.click();
  await input.pressSequentially(term, { delay: 10 });
  await page.evaluate(() => window.scrollTo(0, 120));
  await expect(page).toHaveURL(new RegExp(`q=${term}`));
  await expect(page.getByRole('cell', { name: 'Synthetic Alex Example', exact: true })).toHaveCount(
    1,
  );
  expect(searches).toBeGreaterThan(0);
  expect(searches).toBeLessThanOrEqual(2);
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(100);
  await input.fill('synthetic-no-such-record');
  await expect(page).toHaveURL(/q=synthetic-no-such-record/);
  await expect(page.getByRole('cell', { name: 'Synthetic Alex Example', exact: true })).toHaveCount(
    0,
  );
  await page.goBack();
  await expect(input).toHaveValue(term);
  await expect(page.getByRole('cell', { name: 'Synthetic Alex Example', exact: true })).toHaveCount(
    1,
  );
  await page.goForward();
  await expect(input).toHaveValue('synthetic-no-such-record');
});
test('fee read filters survive back and forward without submitting a financial mutation', async ({
  page,
}) => {
  const f = fixtures();
  await signInDemo(page, f.uiux?.clerk ?? f.fees.clerk);
  await page.goto('/fees');
  let writes = 0;
  page.on('request', (r) => {
    if (r.method() === 'POST' && new URL(r.url()).pathname.startsWith('/api/fees/')) writes++;
  });
  const search = page.getByLabel('Search fee student name, code or ID', { exact: true });
  await search.fill('synthetic-no-such-fee-student');
  await expect(page).toHaveURL(/studentSearch=synthetic-no-such-fee-student/);
  await page.getByText('Filter by charge due date', { exact: true }).click();
  await page.getByLabel('Due from', { exact: true }).fill('2026-01-01');
  await page.getByLabel('Due through', { exact: true }).fill('2026-01-31');
  await page.getByRole('button', { name: 'Apply due filters', exact: true }).click();
  await expect(page).toHaveURL(/from=2026-01-01/);
  await page.goBack();
  await expect(search).toHaveValue('synthetic-no-such-fee-student');
  await expect(page.getByLabel('Due from', { exact: true })).toHaveValue('');
  await page.goForward();
  await expect(page.getByLabel('Due from', { exact: true })).toHaveValue('2026-01-01');
  await expect(page.getByLabel('Due through', { exact: true })).toHaveValue('2026-01-31');
  expect(writes).toBe(0);
  expect(page.url()).not.toMatch(/csrf|token|password|amount=/i);
});
