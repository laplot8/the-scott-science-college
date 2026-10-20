import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { signInDemo, csrfFor, type DemoLogin } from './helpers';
type Fixture = {
  admin: DemoLogin;
  previewAdmin: DemoLogin;
  studentLogin: DemoLogin;
  teacherLogin: DemoLogin;
  studentA: string;
  studentB: string;
  sectionA: string;
  sectionB: string;
  subjectId: string;
  prefix: string;
};
const fixture = () =>
  JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8')).registry as Fixture;
test('registry student own profile and teacher dated roster remain isolated', async ({ page }) => {
  const f = fixture();
  await signInDemo(page, f.studentLogin);
  await page.getByRole('link', { name: 'Academic registry', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Synthetic Alex Example', exact: true })).toHaveCount(
    1,
  );
  await expect(page.getByRole('heading', { name: 'Create student', exact: true })).toHaveCount(0);
  expect((await page.request.get(`/api/registry/records/${f.studentB}`)).status()).toBe(403);
  expect((await page.request.get(`/api/registry/guardians/${f.studentA}`)).status()).toBe(403);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.teacherLogin);
  await page.getByRole('link', { name: 'Academic registry', exact: true }).click();
  await page.getByLabel('Allocated section', { exact: true }).selectOption(f.sectionA);
  await page.getByLabel('Allocated subject', { exact: true }).selectOption(f.subjectId);
  await page.getByLabel('Roster date (Asia/Karachi)', { exact: true }).fill('2026-06-30');
  await page.getByRole('button', { name: 'Load roster', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Synthetic Alex Example', exact: true })).toHaveCount(
    1,
  );
  expect(
    (
      await page.request.get(
        `/api/registry/roster?sectionId=${f.sectionB}&subjectId=${f.subjectId}&date=2026-06-30`,
      )
    ).status(),
  ).toBe(403);
  await page.getByLabel('Roster date (Asia/Karachi)', { exact: true }).fill('2026-07-01');
  await page.getByRole('button', { name: 'Load roster', exact: true }).click();
  await expect(
    page.locator('caption').filter({ hasText: 'Dated roster · 0 students' }),
  ).toBeVisible();
});
test('authorized registry creates, searches, corrects and archives a synthetic profile', async ({
  page,
}) => {
  const f = fixture(),
    code = `DEMO-BROWSER-${randomUUID().slice(0, 8).toUpperCase()}`;
  await signInDemo(page, f.admin);
  await page.goto('/registry');
  const editor = page.getByRole('heading', { name: 'Create student', exact: true }).locator('..');
  await editor.getByLabel('Institutional identifier (DEMO-)', { exact: true }).fill(code);
  await editor
    .getByLabel('Display name (Synthetic …)', { exact: true })
    .fill('Synthetic Browser Student');
  await editor
    .getByLabel('Reason for this change', { exact: true })
    .fill('Synthetic browser creation');
  await editor.getByRole('button', { name: 'Create record', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Saved with audit history.' }),
  ).toBeVisible();
  await page.getByLabel('Search name or identifier', { exact: true }).fill(code);
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('button', { name: `Edit ${code}`, exact: true }).click();
  const edit = page.getByRole('heading', { name: `Edit ${code}`, exact: true }).locator('..');
  await edit
    .getByLabel('Display name (Synthetic …)', { exact: true })
    .fill('Synthetic Corrected Browser Student');
  await edit.getByLabel('Active or archived', { exact: true }).selectOption('false');
  await edit
    .getByLabel('Reason for this change', { exact: true })
    .fill('Synthetic archive with retained source');
  await edit.getByRole('button', { name: 'Save record', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Saved with audit history.' }),
  ).toBeVisible();
  await page.getByLabel('Record status', { exact: true }).selectOption('false');
  await expect(
    page.getByRole('cell', { name: 'Synthetic Corrected Browser Student', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: `History ${code}`, exact: true }).click();
  await expect(page.locator('.history-json')).toContainText('Synthetic Browser Student');
  await expect(page.locator('.history-json')).toContainText('Synthetic Corrected Browser Student');
  const csrf = await csrfFor(page);
  expect(
    (
      await page.request.post('/api/registry/import', {
        headers: { origin: 'https://127.0.0.2:3444', 'x-csrf-token': csrf },
        data: {},
      })
    ).status(),
  ).toBe(404);
  await page.screenshot({
    path: '../../docs/evidence/erp/phase03/registry-history.png',
    fullPage: true,
  });
});
test('CSV browser preview reports rejected rows and never offers a commit action', async ({
  page,
}) => {
  const f = fixture();
  await signInDemo(page, f.previewAdmin);
  await page.goto('/registry');
  await page
    .getByLabel('CSV content (code,name)', { exact: true })
    .fill(
      'code,name\nDEMO-PREVIEW-BROWSER,Synthetic Preview Example\nDEMO-PREVIEW-BROWSER,Synthetic Duplicate Example\nBAD,Actual Person\n',
    );
  await page.getByRole('button', { name: 'Validate preview only', exact: true }).click();
  await expect(page.getByText(/1 accepted · 2 rejected · 0 created/)).toBeVisible();
  await expect(page.getByRole('button', { name: /commit import/i })).toHaveCount(0);
  const template = await page.request.get('/api/registry/template');
  expect(template.status()).toBe(200);
  expect(await template.text()).toContain('code,name');
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `../../docs/evidence/erp/phase03/registry-${width}.png`,
      fullPage: true,
    });
  }
});
