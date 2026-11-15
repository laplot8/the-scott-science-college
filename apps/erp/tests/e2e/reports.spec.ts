import { test, expect } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { unzipSync } from 'fflate';
import { signInDemo, csrfFor, type DemoLogin } from './helpers';
type Fixture = {
  teacher: DemoLogin;
  reviewer: DemoLogin;
  clerk: DemoLogin;
  student: DemoLogin;
  peer: DemoLogin;
  studentId: string;
  sectionId: string;
  subjectId: string;
  prefix: string;
};
const fixture = () =>
  JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8')).reports as Fixture;
const dates = 'from=2026-10-19&to=2026-10-19';
test('Teacher requests a real scoped ZIP, sees queue completion and downloads only the eligible PDFs', async ({
  page,
}) => {
  const f = fixture();
  await signInDemo(page, f.teacher);
  await page.goto(`/reports?${dates}&sectionId=${f.sectionId}&subjectId=${f.subjectId}`);
  await page.getByRole('button', { name: 'Set up Student report bundle', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Student report bundle', exact: true });
  await form.getByRole('button', { name: 'Review report scope', exact: true }).click();
  await expect(form.getByRole('heading', { name: 'Review your report' })).toBeFocused();
  await form.getByRole('button', { name: 'Generate report', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Report request queued.' }),
  ).toBeVisible();
  const job = page.getByRole('article', { name: /Report job/ }).first();
  await expect(job.getByText('Completed', { exact: true })).toBeVisible({ timeout: 45000 });
  await job.getByText('Job details', { exact: true }).click();
  await expect(job).toContainText('2 of 2 student reports attempted.');
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    mkdirSync('../../docs/evidence/erp/phase14', { recursive: true });
    await page.screenshot({
      path: `../../docs/evidence/erp/phase14/reports-${width}.png`,
      fullPage: true,
    });
  }
  const downloadEvent = page.waitForEvent('download');
  await job.getByRole('button', { name: 'Download ZIP', exact: true }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toMatch(/^report-[a-f0-9-]+\.zip$/);
  const path = await download.path();
  expect(Object.keys(unzipSync(readFileSync(path!))).sort()).toEqual([
    'snapshot.txt',
    'student-001.pdf',
    'student-002.pdf',
  ]);
  const csrf = await csrfFor(page);
  expect(
    (
      await page.request.post('/api/reports/request', {
        headers: {
          origin: 'https://127.0.0.2:3444',
          'x-csrf-token': csrf,
          'idempotency-key': randomUUID(),
        },
        data: { kind: 'ZIP', sectionId: f.sectionId, from: '2026-10-19', to: '2026-10-19' },
      })
    ).status(),
  ).toBe(403);
});
test('Principal independently releases a report; Student downloads only an approved own PDF', async ({
  page,
  browser,
}) => {
  const f = fixture();
  await signInDemo(page, f.teacher);
  const view = (await (await page.request.get('/api/reports/view')).json()).data,
    source = view.jobs.find(
      (j: { kind: string; state: string }) => j.kind === 'ZIP' && j.state === 'Completed',
    );
  expect(source).toBeTruthy();
  const peerPdf = source.artifacts.find(
      (a: { kind: string; studentId: string }) =>
        a.kind === 'StudentPDF' && a.studentId !== f.studentId,
    ),
    ownPdf = source.artifacts.find((a: { studentId: string }) => a.studentId === f.studentId),
    bundle = source.artifacts.find((a: { kind: string }) => a.kind === 'ZIP');
  await signInDemo(page, f.reviewer);
  await page.goto(`/reports?focus=${source.id}`);
  const job = page.getByRole('article', { name: `Report job ${source.id}` });
  await job.getByText('Review release to students', { exact: true }).click();
  await job
    .getByLabel(
      'I independently reviewed these generated reports and confirm own-student release.',
      { exact: true },
    )
    .check();
  await job.getByRole('button', { name: 'Release own-student PDFs', exact: true }).click();
  await expect(job).toContainText('Released to eligible students');
  await page
    .getByRole('navigation', { name: 'Report views' })
    .getByRole('link', { name: 'Academic analytics' })
    .click();
  await page.getByLabel('Analytics from local date', { exact: true }).fill('2026-10-19');
  await page
    .getByLabel('Analytics through local date (inclusive)', { exact: true })
    .fill('2026-10-19');
  await page.getByRole('button', { name: 'Load academic analytics', exact: true }).click();
  await expect(
    page.getByText('Recorded period: 2026-10-19 to 2026-10-19', { exact: false }),
  ).toBeVisible();
  const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      baseURL: 'https://127.0.0.2:3444',
    }),
    own = await context.newPage();
  try {
    await signInDemo(own, f.student);
    await own.goto('/reports');
    await expect(
      own.getByRole('heading', { name: 'My released individual reports', exact: true }),
    ).toBeVisible();
    const event = own.waitForEvent('download');
    await own
      .getByRole('button', { name: 'Download my approved PDF', exact: true })
      .first()
      .click();
    const download = await event;
    expect(
      readFileSync((await download.path())!)
        .subarray(0, 5)
        .toString(),
    ).toBe('%PDF-');
    const csrf = await csrfFor(own);
    for (const artifactId of [peerPdf.id, bundle.id])
      expect(
        (
          await own.request.post('/api/reports/download-grant', {
            headers: { origin: 'https://127.0.0.2:3444', 'x-csrf-token': csrf },
            data: { artifactId },
          })
        ).status(),
      ).toBe(404);
    expect((await own.request.get(`/api/reports/download/${ownPdf.id}`)).status()).toBe(400);
    await expect(own.getByRole('heading', { name: 'Report center', exact: true })).toHaveCount(0);
  } finally {
    await context.close();
  }
});
test('Clerk cannot generate without delegation and guarded AI prepares then confirms a real report job', async ({
  page,
}) => {
  const f = fixture();
  await signInDemo(page, f.clerk);
  await page.goto('/reports');
  await expect(page.getByRole('heading', { name: 'Report center', exact: true })).toHaveCount(0);
  const csrf = await csrfFor(page);
  expect(
    (
      await page.request.post('/api/reports/request', {
        headers: {
          origin: 'https://127.0.0.2:3444',
          'x-csrf-token': csrf,
          'idempotency-key': randomUUID(),
        },
        data: {
          kind: 'ZIP',
          sectionId: f.sectionId,
          subjectId: f.subjectId,
          from: '2026-10-19',
          to: '2026-10-19',
        },
      })
    ).status(),
  ).toBe(403);
  await signInDemo(page, f.teacher);
  await page.goto('/assistant/actions');
  await page.getByLabel('Permitted action', { exact: true }).selectOption('requestScopedReport');
  await page.getByLabel('Authorized section ID', { exact: true }).fill(f.sectionId);
  await page
    .getByLabel('Authorized subject ID (required for assigned Teacher scope)', { exact: true })
    .fill(f.subjectId);
  await page.getByLabel('Report from local date', { exact: true }).fill('2026-10-19');
  await page
    .getByLabel('Report through local date (inclusive)', { exact: true })
    .fill('2026-10-19');
  await page.getByLabel('Report output', { exact: true }).selectOption('ClassSummary');
  await page.getByRole('button', { name: 'Prepare proposal only', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Exact action preview' })).toBeVisible();
  await page
    .getByLabel('I reviewed the exact records and explicitly confirm this action.', { exact: true })
    .check();
  await page.getByRole('button', { name: 'Confirm reviewed action once', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Persisted action receipt confirmed.' }),
  ).toBeVisible();
});
