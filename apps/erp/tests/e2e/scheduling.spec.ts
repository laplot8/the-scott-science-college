import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { signInDemo, csrfFor, type DemoLogin } from './helpers';
type F = {
  admin: DemoLogin;
  settingsAdmin: DemoLogin;
  candidateAdmin: DemoLogin;
  clerk: DemoLogin;
  studentLogin: DemoLogin;
  teacherLogin: DemoLogin;
  yearId: string;
  sectionA: string;
  sectionB: string;
  subjectId: string;
  teacherId: string;
  teacherB: string;
  allocationId: string;
  assignmentB: string;
  period1: string;
  period2: string;
  roomId: string;
  headId: string;
  free: string;
  absent: string;
  unavailable: string;
  unknown: string;
  dated: string;
  prefix: string;
};
const fixture = () =>
  JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8')).scheduling as F;
async function week(page: Page, date = '2026-10-19') {
  await page.getByLabel('Week starting', { exact: true }).fill(date);
  await page.getByRole('button', { name: 'Load week', exact: true }).click();
  await expect(page.getByText(new RegExp(`${date} to .*authorized lessons`))).toBeVisible();
}
async function mutate(page: Page, path: string, body: unknown) {
  return page.request.post(`/api/scheduling/${path}`, {
    headers: {
      origin: 'https://127.0.0.2:3444',
      'x-csrf-token': await csrfFor(page),
      'idempotency-key': randomUUID(),
    },
    data: body,
  });
}
test('Student sees enrolled section schedule and Teacher sees only own assigned lessons', async ({
  page,
}) => {
  const f = fixture();
  await signInDemo(page, f.studentLogin);
  await page.getByRole('link', { name: 'Timetable', exact: true }).click();
  await week(page);
  await expect(page.getByText(/1 authorized lessons/)).toBeVisible();
  await expect(page.getByText('Timetable editor', { exact: true })).toHaveCount(0);
  const own = await (await page.request.get('/api/scheduling/week?start=2026-10-19')).json();
  expect(own.data.rows.every((r: { sectionId: string }) => r.sectionId === f.sectionB)).toBe(true);
  expect(
    (
      await page.request.get(`/api/scheduling/week?start=2026-10-19&sectionId=${f.sectionA}`)
    ).status(),
  ).toBe(403);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.teacherLogin);
  await page.goto('/timetable');
  await week(page);
  const lessons = await (await page.request.get('/api/scheduling/week?start=2026-10-19')).json();
  expect(lessons.data.rows.every((r: { teacherId: string }) => r.teacherId === f.teacherId)).toBe(
    true,
  );
  expect(
    (
      await mutate(page, 'versions', {
        yearId: f.yearId,
        name: 'Synthetic Forged Draft',
        start: '2026-10-19',
        end: '2026-10-26',
        slots: [],
        reason: 'Forbidden browser mutation',
      })
    ).status(),
  ).toBe(403);
});
test('Principal edits a draft, publishes it, retains history and restores as a new version', async ({
  page,
}) => {
  const f = fixture();
  await signInDemo(page, f.admin);
  await page.goto('/timetable');
  await week(page);
  const name = `Synthetic Browser Timetable ${randomUUID().slice(0, 8)}`;
  const edit = page.getByText('Timetable editor', { exact: true });
  await edit.click();
  const editor = edit.locator('..');
  await editor.getByLabel('Timetable academic year', { exact: true }).selectOption(f.yearId);
  await editor.getByLabel('Timetable name (Synthetic …)', { exact: true }).fill(name);
  await editor.getByLabel('Timetable start (inclusive)', { exact: true }).fill('2026-10-19');
  await editor.getByLabel('Timetable end (exclusive)', { exact: true }).fill('2026-10-26');
  await editor.getByLabel('Replace current publication', { exact: true }).selectOption(f.headId);
  await editor.getByLabel('Draft creation reason', { exact: true }).fill('Synthetic browser draft');
  await editor.getByRole('button', { name: 'Create draft timetable', exact: true }).click();
  await expect(editor.getByRole('heading', { name: `Editing ${name}`, exact: true })).toBeVisible();
  await editor
    .getByLabel('Lesson teaching assignment', { exact: true })
    .selectOption(f.allocationId);
  await editor.getByLabel('Lesson local date', { exact: true }).fill('2026-10-19');
  await editor.getByLabel('Lesson period', { exact: true }).selectOption(f.period1);
  await editor.getByLabel('Lesson room', { exact: true }).selectOption(f.roomId);
  await editor.getByRole('button', { name: 'Add lesson to local draft', exact: true }).click();
  await expect(
    editor.getByText('1 draft lessons. Changes below remain local until Save draft.'),
  ).toBeVisible();
  await editor
    .getByLabel('Draft save reason', { exact: true })
    .fill('Persist synthetic lesson edit');
  await editor.getByRole('button', { name: 'Save draft lessons', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Saved with audit history.' }),
  ).toBeVisible();
  await editor
    .getByLabel('Publication approval reason', { exact: true })
    .fill('Approve synthetic collision checked lessons');
  await editor.getByRole('button', { name: 'Publish saved timetable', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Timetable published after collision checks.' }),
  ).toBeVisible();
  const vs = (await (await page.request.get('/api/scheduling/versions')).json()).data as {
    _id: string;
    name: string;
    state: string;
    version: number;
  }[];
  const current = vs.find((v) => v.name === name && v.state === 'Published')!;
  expect(current).toBeTruthy();
  expect(vs.find((v) => v._id === f.headId)?.state).toBe('Superseded');
  await page.getByText('Published and historical versions', { exact: true }).click();
  const historical = page
    .getByRole('heading', { name: `Synthetic Base Timetable ${f.prefix}`, exact: true })
    .locator('..');
  await historical
    .getByLabel(`Current version to replace for Synthetic Base Timetable ${f.prefix}`, {
      exact: true,
    })
    .selectOption(current._id);
  await historical
    .getByLabel(`Restore reason for Synthetic Base Timetable ${f.prefix}`, { exact: true })
    .fill('Restore synthetic original snapshots');
  await historical.getByRole('button', { name: 'Restore as new publication', exact: true }).click();
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'Historical lessons restored as a new validated publication.' }),
  ).toBeVisible();
  await week(page);
  await expect(page.getByText(/2 authorized lessons/)).toBeVisible();
  await page.screenshot({
    path: '../../docs/evidence/erp/phase04/publication-history.png',
    fullPage: true,
  });
});
test('Principal setting editor saves real calendar data and replacement lookup explains exclusions', async ({
  page,
}) => {
  const f = fixture();
  await signInDemo(page, f.settingsAdmin);
  await page.goto('/timetable');
  const used = new Set(
    (
      (await (await page.request.get('/api/scheduling/settings?kind=SchoolDayCalendar')).json())
        .data.rows as {
        data: { kind: string; date?: string };
      }[]
    )
      .filter((s) => s.data.kind === 'SchoolDayCalendar')
      .map((s) => s.data.date),
  );
  const date = Array.from(
    { length: 28 },
    (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`,
  ).find((d) => !used.has(d));
  if (!date)
    throw new Error('Synthetic browser calendar fixture pool exhausted; no overwrite performed.');
  await page.getByText('Calendar, periods, rooms and eligibility', { exact: true }).click();
  await page
    .getByLabel('Scheduling setting type', { exact: true })
    .selectOption('SchoolDayCalendar');
  const code = `DEMO-BROWSER-DAY-${randomUUID().slice(0, 8).toUpperCase()}`;
  await page.getByLabel('Setting identifier (DEMO-)', { exact: true }).fill(code);
  await page
    .getByLabel('Setting name (Synthetic …)', { exact: true })
    .fill('Synthetic Browser Holiday');
  await page.getByLabel('Setting academic year', { exact: true }).selectOption(f.yearId);
  await page.getByLabel('Declared local date', { exact: true }).fill(date);
  await page.getByLabel('Declaration status', { exact: true }).selectOption('Holiday');
  await page
    .getByLabel('Setting change reason', { exact: true })
    .fill('Synthetic browser calendar declaration');
  await page.getByRole('button', { name: 'Save setting', exact: true }).click();
  await expect(
    page.getByRole('cell', { name: code + ' · SchoolDayCalendar', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: `Edit ${code}`, exact: true }).click();
  await page
    .getByLabel('Setting name (Synthetic …)', { exact: true })
    .fill('Synthetic Corrected Browser Holiday');
  await page
    .getByLabel('Setting change reason', { exact: true })
    .fill('Correct synthetic holiday display');
  await page.getByRole('button', { name: 'Save setting', exact: true }).click();
  await expect(
    page
      .getByRole('row')
      .filter({ has: page.getByRole('cell', { name: code + ' · SchoolDayCalendar', exact: true }) })
      .getByRole('cell', { name: 'Synthetic Corrected Browser Holiday · Active', exact: true }),
  ).toBeVisible();
  await page.getByText('Replacement availability', { exact: true }).click();
  await page.getByLabel('Replacement section', { exact: true }).selectOption(f.sectionA);
  await page.getByLabel('Replacement period', { exact: true }).selectOption(f.period1);
  await page.getByLabel('Replacement local date', { exact: true }).fill('2026-10-19');
  await page.getByLabel('Replacement subject', { exact: true }).selectOption(f.subjectId);
  await page.getByRole('button', { name: 'Check replacement availability', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Available', exact: true })).not.toHaveCount(0);
  const result = (
    await (
      await page.request.get(
        `/api/scheduling/replacement-candidates?sectionId=${f.sectionA}&periodId=${f.period1}&date=2026-10-19&subjectId=${f.subjectId}`,
      )
    ).json()
  ).data;
  expect(result.readOnly).toBe(true);
  expect(
    result.candidates.find((c: { teacherId: string }) => c.teacherId === f.absent).reasons,
  ).toContain('Absent');
  expect(
    result.candidates.find((c: { teacherId: string }) => c.teacherId === f.free).available,
  ).toBe(true);
  await expect(page.getByRole('button', { name: /assign replacement/i })).toHaveCount(0);
});
test('Clerk operational view is responsive, printable and recovers from a real HTTP error', async ({
  page,
}) => {
  const f = fixture();
  await signInDemo(page, f.clerk);
  let block = true;
  await page.route('**/api/scheduling/week?*', async (route) => {
    if (block)
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ ok: false, error: { message: 'Synthetic dependency outage' } }),
      });
    else await route.continue();
  });
  await page.goto('/timetable');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Synthetic dependency outage' }),
  ).toBeVisible();
  block = false;
  await page.getByRole('button', { name: 'Reload scheduling data', exact: true }).click();
  await week(page);
  await expect(page.getByText('Timetable editor', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Show list', exact: true }).click();
  await expect(
    page.getByRole('table', { name: 'Authorized weekly lessons', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Show week cards', exact: true }).click();
  const require = createRequire(import.meta.url);
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const violations = await page.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe: { run: () => Promise<{ violations: { id: string; impact: string }[] }> };
      }
    ).axe;
    return (await axe.run()).violations.filter((v) => ['serious', 'critical'].includes(v.impact));
  });
  expect(violations).toEqual([]);
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `../../docs/evidence/erp/phase04/timetable-${width}.png`,
      fullPage: true,
    });
  }
  await page.evaluate(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => {
      (window as unknown as { printed: number }).printed++;
    };
  });
  await page.getByRole('button', { name: 'Print schedule', exact: true }).click();
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('header')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Class timetable', exact: true })).toBeVisible();
  await page.screenshot({
    path: '../../docs/evidence/erp/phase04/print-schedule.png',
    fullPage: true,
  });
});
