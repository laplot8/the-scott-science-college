import { test, expect } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { signInDemo, csrfFor, type DemoLogin } from './helpers';
type F = {
  teacher: DemoLogin;
  lessonId: string;
  studentBCode: string;
  staffLogin: DemoLogin;
  staffId: string;
};
const fixture = () =>
  JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8')).actions as F;
test('Teacher previews exact attendance without posting, explicitly confirms once and sees a persisted receipt', async ({
  page,
}) => {
  const f = fixture();
  await signInDemo(page, f.teacher);
  await page.goto('/assistant/actions');
  await page.getByLabel('Teaching local date', { exact: true }).fill('2026-10-19');
  await page.getByRole('button', { name: 'Load my dated lessons', exact: true }).click();
  await page.getByLabel('Permitted action', { exact: true }).selectOption('recordAttendance');
  await page.getByLabel('My assigned dated lesson', { exact: true }).selectOption(f.lessonId);
  await page
    .getByLabel('Absent stable roll numbers (comma or space separated)', { exact: true })
    .fill(f.studentBCode);
  await page
    .getByLabel('Action reason', { exact: true })
    .fill('Synthetic browser guarded attendance');
  const preparationResponse = page.waitForResponse(
    (r) => r.url().endsWith('/api/assistant/actions') && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Prepare proposal only', exact: true }).click();
  const prepared = (await (await preparationResponse).json()).data as { expiresAt: string };
  const expectedLocalExpiry =
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Karachi',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(prepared.expiresAt)) + ' PKT';
  await expect(page.getByText(`expires ${expectedLocalExpiry}`, { exact: false })).toBeVisible();
  await expect(
    page.getByRole('table', { name: 'Exact proposed attendance roster', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Proposal prepared. No business change has been committed.'),
  ).toBeVisible();
  const button = page.getByRole('button', { name: 'Confirm reviewed action once', exact: true });
  await expect(button).toBeDisabled();
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    mkdirSync('../../docs/evidence/erp/phase13', { recursive: true });
    await page.screenshot({
      path: `../../docs/evidence/erp/phase13/action-${width}.png`,
      fullPage: true,
    });
  }
  await page
    .getByLabel('I reviewed the exact records and explicitly confirm this action.', { exact: true })
    .check();
  await button.click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Persisted action receipt confirmed.' }),
  ).toBeVisible();
  await expect(button).toBeDisabled();
  await expect(page.getByText('Confirmed', { exact: false }).last()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('region', { name: 'Exact action preview' })).toHaveCount(0);
});
test('Staff cancels own leave proposal without posting and cannot forge a write tool or role', async ({
  page,
}) => {
  const f = fixture();
  await signInDemo(page, f.staffLogin);
  await page.goto('/assistant/actions');
  await page.getByLabel('Permitted action', { exact: true }).selectOption('requestOwnLeave');
  await page.getByLabel('My linked profile', { exact: true }).selectOption(f.staffId);
  await page.getByLabel('From local date', { exact: true }).fill('2026-10-23');
  await page.getByLabel('Until local date (exclusive)', { exact: true }).fill('2026-10-24');
  await page
    .getByLabel('Action reason', { exact: true })
    .fill('Synthetic browser cancellation evidence');
  await page.getByRole('button', { name: 'Prepare proposal only', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Exact action preview' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel proposal', exact: true }).click();
  await expect(page.getByText('Proposal cancelled. No business change committed.')).toBeVisible();
  const csrf = await csrfFor(page);
  expect(
    (
      await page.request.post('/api/assistant/actions', {
        headers: { origin: 'https://127.0.0.2:3444', 'x-csrf-token': csrf },
        data: {
          operation: 'Propose',
          payload: { tool: 'paySalary', role: 'Principal', input: {} },
        },
      })
    ).status(),
  ).toBe(400);
});
