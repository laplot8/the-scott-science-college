import { test, expect } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { signInDemo, csrfFor, type DemoLogin } from './helpers';
type F = {
  student: DemoLogin;
  teacher: DemoLogin;
  clerk: DemoLogin;
  principal: DemoLogin;
  staff: DemoLogin;
  studentId: string;
  sectionId: string;
  subjectId: string;
  unassignedSectionId: string;
};
const fixture = () =>
  (JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8')) as { assistant: F })
    .assistant;
test('Student private demo reads own sources, clarifies Urdu dates and remains accessible on mobile', async ({
  page,
}) => {
  const f = fixture();
  await signInDemo(page, f.student);
  await page.getByText('Messages & help', { exact: true }).click();
  await page.getByRole('link', { name: 'Private assistant', exact: true }).click();
  await expect(
    page.getByText('Local deterministic demo — not a real AI model.', { exact: true }),
  ).toBeVisible();
  await page.getByLabel('Read source', { exact: true }).selectOption('getOwnProfile');
  await page.getByLabel('Your question', { exact: true }).fill('My profile');
  await page.getByRole('button', { name: 'Read authorized sources', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Read 1 · Answer', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Source records for read 1' })).toContainText(
    'Synthetic Assistant Student',
  );
  await expect(
    page.getByRole('link', { name: 'Own synthetic profile', exact: true }),
  ).toHaveAttribute('href', `/registry?record=${f.studentId}`);
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    mkdirSync('../../docs/evidence/erp/phase12', { recursive: true });
    await page.screenshot({
      path: `../../docs/evidence/erp/phase12/assistant-${width}.png`,
      fullPage: true,
    });
  }
  const require = createRequire(import.meta.url);
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  expect(
    await page.evaluate(async () => {
      const r = await (
        window as unknown as { axe: { run: () => Promise<{ violations: { impact: string }[] }> } }
      ).axe.run();
      return r.violations.filter((v) => ['serious', 'critical'].includes(v.impact));
    }),
  ).toEqual([]);
  await page.getByLabel('Answer language').selectOption('ur');
  await page.getByLabel('Read source', { exact: true }).selectOption('getOwnAttendance');
  await page.getByLabel('Your question', { exact: true }).fill('کل میری حاضری');
  await page.getByRole('button', { name: 'Read authorized sources', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Read 2 · Clarification', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Clear local conversation', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Read 1 · Answer', exact: true })).toHaveCount(0);
  const csrf = await csrfFor(page);
  expect(
    (
      await page.request.post('/api/assistant', {
        headers: { origin: 'https://127.0.0.2:3444', 'x-csrf-token': csrf },
        data: {
          message: 'Read sources',
          tool: 'getPrincipalOperationalSummary',
          from: '2026-10-19',
          to: '2026-10-19',
        },
      })
    ).status(),
  ).toBe(403);
});
test('Teacher can read assigned class but cannot forge section, role or write tool authority', async ({
  page,
}) => {
  const f = fixture();
  await signInDemo(page, f.teacher);
  await page.goto('/assistant');
  await page.getByLabel('Read source', { exact: true }).selectOption('getClassAttendanceSummary');
  await page.getByLabel('Your question').fill('Read selected class sources');
  await page.getByLabel('From local date', { exact: true }).fill('2026-10-19');
  await page.getByLabel('Through local date', { exact: true }).fill('2026-10-19');
  await page.getByLabel('Assigned section ID', { exact: true }).fill(f.sectionId);
  await page.getByLabel('Assigned subject ID', { exact: true }).fill(f.subjectId);
  await page.getByRole('button', { name: 'Read authorized sources', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Read 1 · Answer', exact: true })).toBeVisible();
  const csrf = await csrfFor(page),
    headers = { origin: 'https://127.0.0.2:3444', 'x-csrf-token': csrf },
    data = {
      message: 'Read sources',
      tool: 'getClassAttendanceSummary',
      from: '2026-10-19',
      to: '2026-10-19',
      sectionId: f.unassignedSectionId,
      subjectId: f.subjectId,
    };
  expect((await page.request.post('/api/assistant', { headers, data })).status()).toBe(403);
  expect(
    (
      await page.request.post('/api/assistant', { headers, data: { ...data, role: 'Principal' } })
    ).status(),
  ).toBe(400);
  expect(
    (
      await page.request.post('/api/assistant', {
        headers,
        data: { message: 'Approve', tool: 'approvePayroll' },
      })
    ).status(),
  ).toBe(400);
});
for (const role of ['clerk', 'staff'] as const)
  test(`${role} receives only its authenticated allowed read tools`, async ({ page }) => {
    const f = fixture();
    await signInDemo(page, f[role]);
    await page.goto('/assistant');
    const tool = role === 'clerk' ? 'getClerkPendingRequests' : 'getOwnProfile';
    await page.getByLabel('Read source', { exact: true }).selectOption(tool);
    await page.getByLabel('Your question').fill('Read authorized synthetic sources');
    await page.getByLabel('From local date', { exact: true }).fill('2026-10-19');
    await page.getByLabel('Through local date', { exact: true }).fill('2026-10-19');
    await page.getByRole('button', { name: 'Read authorized sources', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Read 1 · Answer', exact: true })).toBeVisible();
    const response = await page.request.get('/api/assistant');
    expect(response.headers()['cache-control']).toContain('no-store');
    const body = await response.json();
    expect(body.data.externalProcessing).toBe(false);
    expect(body.data.availableTools).toContain(tool);
    if (role === 'staff')
      expect(body.data.availableTools).not.toContain('getPrincipalOperationalSummary');
  });

test('Principal assistant UI is unavailable and the API only exposes nonfinancial sources', async ({
  page,
}) => {
  await signInDemo(page, fixture().principal);
  await page.goto('/assistant');
  await expect(
    page.getByText('The assistant is unavailable in the Principal workspace.'),
  ).toBeVisible();
  const view = await page.request.get('/api/assistant');
  expect(view.status()).toBe(200);
  expect((await view.json()).data.availableTools).toContain('getPrincipalOperationalSummary');
  const headers = { origin: 'https://127.0.0.2:3444', 'x-csrf-token': await csrfFor(page) };
  const input = {
    message: 'Summarize authorized operations',
    from: '2026-10-19',
    to: '2026-10-19',
  };
  const summary = await page.request.post('/api/assistant', {
    headers,
    data: { ...input, tool: 'getPrincipalOperationalSummary' },
  });
  expect(summary.status()).toBe(200);
  const data = (await summary.json()).data;
  expect(data).toMatchObject({
    status: 'Answer',
    tool: 'getPrincipalOperationalSummary',
    summary: { basis: 'Authorized attendance, assessments and teaching allocations.' },
  });
  expect(JSON.stringify(data)).not.toMatch(/salaryPaid|netPaisa|financeTotals|\bPKR\b/);
  const restricted = await page.request.post('/api/assistant', {
    headers,
    data: { ...input, tool: 'getClerkPendingRequests' },
  });
  expect(restricted.status()).toBe(403);
});
