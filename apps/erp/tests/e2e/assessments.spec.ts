import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { signInDemo, csrfFor, type DemoLogin } from './helpers';
type F = {
  assessmentTeacher?: DemoLogin;
  attendanceTeacher: DemoLogin;
  studentLogin: DemoLogin;
  otherStudentLogin: DemoLogin;
  reviewer: DemoLogin;
  assignmentB: string;
  termId: string;
  studentA: string;
  studentB: string;
  studentACode: string;
  studentBCode: string;
  prefix: string;
};
const fixture = () =>
  JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8')).assessments as F;
test('Teacher records zero and absence, Principal publishes, Student receives only own source and sheet', async ({
  page,
}) => {
  const f = fixture(),
    title = `Synthetic Browser Assessment ${f.prefix}`;
  await signInDemo(page, f.attendanceTeacher);
  await page.getByRole('link', { name: 'Exams & results', exact: true }).click();
  await page.getByText('Create test or examination', { exact: true }).click();
  await page
    .getByLabel('Assessment teaching assignment', { exact: true })
    .selectOption(f.assignmentB);
  await page.getByLabel('Assessment term', { exact: true }).selectOption(f.termId);
  await page.getByLabel('Assessment academic date', { exact: true }).fill('2026-10-19');
  await page.getByLabel('Synthetic assessment title', { exact: true }).fill(title);
  await page.getByLabel('Maximum points', { exact: true }).fill('100');
  await page
    .getByLabel('Assessment creation reason', { exact: true })
    .fill('Synthetic browser assessment entry');
  await page.getByRole('button', { name: 'Create assessment draft', exact: true }).click();
  const article = page.getByRole('article', { name: title, exact: true });
  await expect(article).toBeVisible();
  await article.getByText('Manage source marks', { exact: true }).click();
  await article.getByLabel(`Student for ${title}`, { exact: true }).selectOption(f.studentA);
  await article.getByLabel(`Mark state ${title}`, { exact: true }).selectOption('Scored');
  await article.getByLabel(`Obtained points ${title}`, { exact: true }).fill('0');
  await article
    .getByLabel(`Teacher remark ${title}`, { exact: true })
    .fill('Synthetic recorded teacher zero');
  await article
    .getByLabel(`Mark reason ${title}`, { exact: true })
    .fill('Synthetic exact recorded zero');
  await article.getByRole('button', { name: 'Save source mark', exact: true }).click();
  await expect(article.getByRole('cell', { name: 'Scored · 0.00', exact: true })).toBeVisible();
  await article.getByLabel(`Student for ${title}`, { exact: true }).selectOption(f.studentB);
  await article.getByLabel(`Mark state ${title}`, { exact: true }).selectOption('Absent');
  await article.getByLabel(`Obtained points ${title}`, { exact: true }).fill('');
  await article.getByLabel(`Teacher remark ${title}`, { exact: true }).fill('');
  await article.getByRole('button', { name: 'Save source mark', exact: true }).click();
  await expect(
    article.getByRole('cell', { name: 'Absent · Not assessed', exact: true }),
  ).toBeVisible();
  await article
    .getByLabel(`Submission reason ${title}`, { exact: true })
    .fill('Synthetic submit full source roster');
  await article.getByRole('button', { name: 'Submit for independent review', exact: true }).click();
  await expect(article.getByText('In review', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.studentLogin);
  await page.goto('/assessments');
  await expect(
    page.getByText('No published results match these filters.', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.reviewer);
  await page.goto('/assessments');
  await article.getByText('Review assessment', { exact: true }).click();
  await article.getByLabel(`Review decision ${title}`, { exact: true }).selectOption('Publish');
  await article
    .getByLabel(`Review reason ${title}`, { exact: true })
    .fill('Synthetic independent source review');
  await article.getByRole('button', { name: 'Record independent review', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Independent review saved' }),
  ).toBeVisible();
  await expect(article).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.studentLogin);
  await page.goto('/assessments');
  const table = page.getByRole('table', { name: 'Own published results', exact: true });
  await expect(table.getByRole('cell', { name: '0.00 / 100.00', exact: true })).toBeVisible();
  await expect(table).not.toContainText(f.studentBCode);
  await expect(table).toContainText('Synthetic recorded teacher zero');
  const href = await table
    .getByRole('link', { name: 'Download own result sheet', exact: true })
    .getAttribute('href');
  const response = await page.request.get(href!);
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain('Synthetic recorded teacher zero');
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `../../docs/evidence/erp/phase07/student-${width}.png`,
      fullPage: true,
    });
  }
  await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
  expect(
    await page.evaluate(async () => {
      const axe = (
        window as unknown as { axe: { run: () => Promise<{ violations: { impact: string }[] }> } }
      ).axe;
      return (await axe.run()).violations.filter((v) => ['serious', 'critical'].includes(v.impact));
    }),
  ).toEqual([]);
});
test('published correction remains separate until independent review and changes own history reproducibly', async ({
  page,
}) => {
  const f = fixture(),
    title = `Synthetic Browser Assessment ${f.prefix}`;
  await signInDemo(page, f.attendanceTeacher);
  await page.goto('/assessments');
  const article = page.getByRole('article', { name: title, exact: true });
  await article.getByText('View source marks and history', { exact: true }).click();
  await article
    .getByLabel(`Correction reason ${title}`, { exact: true })
    .fill('Synthetic controlled correction');
  await article.getByRole('button', { name: 'Begin audited correction', exact: true }).click();
  await expect(article.getByText('Draft', { exact: true })).toBeVisible();
  await article.getByLabel(`Student for ${title}`, { exact: true }).selectOption(f.studentA);
  await article.getByLabel(`Mark state ${title}`, { exact: true }).selectOption('Scored');
  await article.getByLabel(`Obtained points ${title}`, { exact: true }).fill('75.50');
  await article
    .getByLabel(`Teacher remark ${title}`, { exact: true })
    .fill('Synthetic corrected teacher source');
  await article
    .getByLabel(`Mark reason ${title}`, { exact: true })
    .fill('Synthetic reviewed correction reason');
  await article.getByRole('button', { name: 'Save source mark', exact: true }).click();
  await expect(article.getByRole('cell', { name: 'Scored · 75.50', exact: true })).toBeVisible();
  await article
    .getByLabel(`Submission reason ${title}`, { exact: true })
    .fill('Synthetic corrected revision submission');
  await article.getByRole('button', { name: 'Submit for independent review', exact: true }).click();
  await expect(article.getByText('In review', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.studentLogin);
  await page.goto('/assessments');
  await expect(page.getByRole('cell', { name: '0.00 / 100.00', exact: true })).toBeVisible();
  // A separate reviewer fixture prevents TOTP-counter reuse across browser journeys.
  const raw = JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8'));
  const reviewer = raw.assessments.correctionReviewer as DemoLogin;
  expect(reviewer).toBeTruthy();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, reviewer);
  await page.goto('/assessments');
  await article.getByText('Review assessment', { exact: true }).click();
  await article.getByLabel(`Review decision ${title}`, { exact: true }).selectOption('Publish');
  await article
    .getByLabel(`Review reason ${title}`, { exact: true })
    .fill('Synthetic approve separate correction');
  await article.getByRole('button', { name: 'Record independent review', exact: true }).click();
  await expect(article).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.studentLogin);
  await page.goto('/assessments');
  await expect(page.getByRole('cell', { name: '75.50 / 100.00', exact: true })).toBeVisible();
  await page.getByText('Filter results and versions', { exact: true }).click();
  await page.getByLabel('Result versions', { exact: true }).selectOption('true');
  await page.getByRole('button', { name: 'Filter own results', exact: true }).click();
  await expect(page.getByRole('cell', { name: '0.00 / 100.00', exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: '75.50 / 100.00', exact: true })).toBeVisible();
});
test('Student direct publication and forged own-results selectors are denied', async ({ page }) => {
  const f = fixture();
  await signInDemo(page, f.otherStudentLogin);
  await page.goto('/assessments');
  await expect(page.getByRole('cell', { name: 'Absent', exact: true })).toBeVisible();
  await expect(
    page.getByRole('table', { name: 'Own published results', exact: true }),
  ).not.toContainText('Synthetic corrected teacher source');
  const r = await page.request.post(`/api/assessments/${randomUUID()}/review`, {
    headers: {
      origin: 'https://127.0.0.2:3444',
      'x-csrf-token': await csrfFor(page),
      'idempotency-key': randomUUID(),
    },
    data: { version: 1, decision: 'Publish', reason: 'Synthetic forbidden publication' },
  });
  expect([403, 404]).toContain(r.status());
  expect(
    (await page.request.get(`/api/assessments/results?studentId=${f.studentA}`)).status(),
  ).toBe(400);
});
