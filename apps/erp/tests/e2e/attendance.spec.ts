import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { signInDemo, csrfFor, type DemoLogin } from './helpers';
type F = {
  attendanceTeacher: DemoLogin;
  studentLogin: DemoLogin;
  otherStudentLogin: DemoLogin;
  reviewer: DemoLogin;
  clerk: DemoLogin;
  staffLogin: DemoLogin;
  staffId: string;
  teacherB: string;
  lessonId: string;
  studentBCode: string;
  studentA: string;
  studentB: string;
};
const fixture = () =>
  JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8')).attendance as F;
test('Teacher reviews exact rolls, confirms once and Student sees only own absence', async ({
  page,
}) => {
  const f = fixture();
  await signInDemo(page, f.attendanceTeacher);
  await page.getByText('People & attendance', { exact: true }).click();
  await page.getByRole('link', { name: 'Attendance & leave', exact: true }).click();
  await page.getByText('Mark attendance', { exact: true }).click();
  await page.getByRole('button', { name: 'All loaded dates', exact: true }).click();
  await page.getByLabel('Assigned lesson', { exact: true }).selectOption(f.lessonId);
  await page
    .getByLabel('Absent roll identifiers (DEMO- codes)', { exact: true })
    .fill(f.studentBCode);
  await page
    .getByLabel('Attendance entry reason', { exact: true })
    .fill('Synthetic browser roll verification');
  await page
    .getByRole('button', { name: 'Preview all present except absences', exact: true })
    .click();
  await expect(page.getByRole('table', { name: 'Attendance preview', exact: true })).toBeVisible();
  await expect(page.getByText(/2 eligible · 1 Present · 1 Absent · 0 Leave/)).toBeVisible();
  await page
    .getByLabel('I reviewed the complete dated roster and confirm these statuses', { exact: true })
    .check();
  await page
    .getByLabel('Confirmation reason', { exact: true })
    .fill('Confirm synthetic browser roster');
  await page.getByRole('button', { name: 'Confirm and lock attendance', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Attendance confirmed and locked.' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('table', { name: 'Authorized attendance records', exact: true })
      .getByRole('row'),
  ).toHaveCount(3);
  await page.screenshot({
    path: '../../docs/evidence/erp/phase05/teacher-confirmation.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.studentLogin);
  await page.goto('/attendance');
  await page.getByRole('button', { name: 'All loaded dates', exact: true }).click();
  const table = page.getByRole('table', { name: 'Authorized attendance records', exact: true });
  await expect(table.getByRole('row')).toHaveCount(2);
  await expect(table.getByRole('cell', { name: 'Absent', exact: true })).toHaveCount(1);
  const view = (await (await page.request.get('/api/attendance/view')).json()).data;
  expect(view.studentRows.every((r: { studentId: string }) => r.studentId === f.studentB)).toBe(
    true,
  );
  expect(view.sessions.flatMap((s: { roster: unknown[] }) => s.roster).length).toBe(1);
  expect(
    (
      await page.request.post('/api/attendance/preview', {
        headers: {
          origin: 'https://127.0.0.2:3444',
          'x-csrf-token': await csrfFor(page),
          'idempotency-key': randomUUID(),
        },
        data: { occurrenceId: f.lessonId, absentCodes: [], reason: 'Forbidden direct student API' },
      })
    ).status(),
  ).toBe(403);
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `../../docs/evidence/erp/phase05/student-${width}.png`,
      fullPage: true,
    });
  }
});
test('Staff submits pending leave with restricted evidence and can cancel it', async ({ page }) => {
  const f = fixture();
  await signInDemo(page, f.staffLogin);
  await page.goto('/attendance');
  await page.getByText('New leave request', { exact: true }).click();
  await page.getByLabel('My leave profile', { exact: true }).selectOption(f.staffId);
  await page.getByLabel('Leave start (inclusive)', { exact: true }).fill('2026-10-24');
  await page.getByLabel('Leave end (exclusive)', { exact: true }).fill('2026-10-25');
  await page.getByLabel('Leave reason', { exact: true }).fill('Synthetic browser staff leave');
  await page
    .getByLabel('Synthetic leave evidence', { exact: true })
    .fill('Synthetic local evidence only');
  await page.getByRole('button', { name: 'Request leave', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Leave requested as Pending.' }),
  ).toBeVisible();
  await expect(page.getByText(/Staff · 2026-10-24 to 2026-10-25 · Pending/)).toBeVisible();
  await page
    .getByLabel('Own leave cancellation reason', { exact: true })
    .fill('Cancel synthetic pending request');
  await page.getByRole('button', { name: 'Cancel my leave', exact: true }).click();
  await expect(page.getByText(/Staff · 2026-10-24 to 2026-10-25 · Cancelled/)).toBeVisible();
});
test('Office entry needs independent Principal verification and creates blocked/internal events', async ({
  page,
}) => {
  const f = fixture();
  await signInDemo(page, f.clerk);
  await page.goto('/attendance');
  await page.getByText('Record employee attendance', { exact: true }).click();
  await page.getByLabel('Employee profile', { exact: true }).selectOption(f.teacherB);
  await page.getByLabel('Employee attendance date', { exact: true }).fill('2026-10-19');
  await page.getByLabel('Employee attendance status', { exact: true }).selectOption('Absent');
  await page
    .getByLabel('Employee entry reason', { exact: true })
    .fill('Synthetic teacher absence declaration');
  await page.getByRole('button', { name: 'Submit employee attendance', exact: true }).click();
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'Employee attendance submitted for independent verification.' }),
  ).toBeVisible();
  const view = (await (await page.request.get('/api/attendance/view')).json()).data;
  const row = view.employees.find((r: { personId: string }) => r.personId === f.teacherB);
  expect(row.state).toBe('PendingVerification');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.reviewer);
  await page.goto('/attendance');
  await page.getByRole('button', { name: 'Employee attendance', exact: true }).click();
  const pending = page
    .locator('article')
    .filter({ hasText: 'PendingVerification' })
    .filter({ hasText: 'Synthetic TEACHER-B' })
    .last();
  await pending
    .getByLabel('Employee verification review reason', { exact: true })
    .fill('Independent synthetic employee review');
  await pending.getByRole('button', { name: 'Review employee verification', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Saved with audit history.' }),
  ).toBeVisible();
  const after = (await (await page.request.get('/api/attendance/view')).json()).data;
  expect(after.employees.find((r: { _id: string }) => r._id === row._id).state).toBe('Verified');
  expect(after.events.filter((e: { resourceId: string }) => e.resourceId === row._id).length).toBe(
    2,
  );
  await page.getByRole('button', { name: 'Review and history', exact: true }).click();
  await expect(page.getByText(/guardian-absence · BlockedConfiguration/).first()).toBeVisible();
  await page.screenshot({
    path: '../../docs/evidence/erp/phase05/principal-monitoring.png',
    fullPage: true,
  });
});
