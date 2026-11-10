import { test, expect, type Page } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { confirmReview, csrfFor, openWorkspacePage, signInDemo, type DemoLogin } from './helpers';
type F = {
  clerk: DemoLogin;
  reviewer: DemoLogin;
  assigner: DemoLogin;
  verifier: DemoLogin;
  expenseClerk: DemoLogin;
  expenseReviewer: DemoLogin;
  staffLogin: DemoLogin;
  freeLogin: DemoLogin;
  other: DemoLogin;
  staffId: string;
  free: string;
  replacementLessonId: string;
  prefix: string;
  payrollPeriod: { start: string; end: string; workDate: string };
};
const fixture = () =>
  (JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8')) as { payroll: F })
    .payroll;
const view = async (page: Page) =>
  (await (await page.request.get('/api/payroll/view')).json()).data as {
    proposals: { _id: string; payload: { personId: string } }[];
    runs: { _id: string; state: string; lines: { personId: string }[] }[];
    lines: { _id: string; personId: string }[];
  };
test('approved contract and verified attendance drive payroll, independent approval and own Paid payslip', async ({
  page,
  browser,
}) => {
  const f = fixture();
  await signInDemo(page, f.clerk);
  await openWorkspacePage(page, '/payroll');
  await page
    .getByLabel('Employee search (name, DEMO code or UUID)', { exact: true })
    .fill(f.staffId);
  await page.getByRole('button', { name: 'Find payroll employees', exact: true }).click();
  await expect(page.getByText('1 matching employees · page 1', { exact: true })).toBeVisible();
  await page.getByText('Propose synthetic salary contract version', { exact: true }).click();
  await page.getByLabel('Contract employee', { exact: true }).selectOption(f.staffId);
  await page.getByLabel('Contract effective start', { exact: true }).fill(f.payrollPeriod.start);
  await page
    .getByLabel('Contract effective end (exclusive)', { exact: true })
    .fill(f.payrollPeriod.end);
  await page.getByLabel('Monthly base PKR', { exact: true }).fill('100000.00');
  await page.getByLabel('Monthly allowances PKR', { exact: true }).fill('1000.00');
  await page.getByLabel('Fixed monthly deductions PKR', { exact: true }).fill('100.00');
  await page
    .getByLabel('Synthetic attendance calculation', { exact: true })
    .selectOption('NoDeduction');
  await page
    .getByLabel('Explicit synthetic work dates (YYYY-MM-DD, one per line)', { exact: true })
    .fill(f.payrollPeriod.workDate);
  await page
    .getByLabel('Contract proposal reason', { exact: true })
    .fill('Synthetic browser salary contract');
  await page.getByRole('button', { name: 'Propose salary contract', exact: true }).click();
  await expect(page.getByText('Saved with audit history.', { exact: true })).toBeVisible();
  const q = (await view(page)).proposals.find((q) => q.payload.personId === f.staffId)!;
  const reviewer = await browser.newPage({
    baseURL: 'https://127.0.0.2:3444',
    ignoreHTTPSErrors: true,
  });
  await signInDemo(reviewer, f.reviewer);
  await reviewer.goto('/payroll');
  const proposal = reviewer.getByRole('article', { name: `Salary proposal ${q._id}`, exact: true });
  await proposal.getByText('Review salary proposal', { exact: true }).click();
  await proposal
    .getByLabel('Salary proposal review reason', { exact: true })
    .fill('Synthetic independently approved salary contract');
  await proposal
    .getByRole('button', { name: 'Record salary proposal review', exact: true })
    .click();
  await confirmReview(reviewer, 'Record salary proposal review');
  await expect(proposal.locator('.state-badge')).toHaveText('Approved');
  await page.getByRole('button', { name: 'Refresh salary and finance', exact: true }).click();
  await page.getByRole('button', { name: 'Payroll runs', exact: true }).click();
  await page.getByText('Prepare verified monthly payroll', { exact: true }).click();
  await page.getByLabel('Payroll month start', { exact: true }).fill(f.payrollPeriod.start);
  await page.getByLabel('Payroll month end (exclusive)', { exact: true }).fill(f.payrollPeriod.end);
  await page.locator(`input[name="personIds"][value="${f.staffId}"]`).check();
  await page
    .getByLabel('Payroll preparation reason', { exact: true })
    .fill('Synthetic browser verified payroll');
  await page.getByRole('button', { name: 'Prepare payroll preview', exact: true }).click();
  await expect
    .poll(
      async () =>
        (await view(page)).runs.filter((r) => r.lines.some((l) => l.personId === f.staffId)).length,
    )
    .toBe(1);
  const r = (await view(page)).runs.find((r) => r.lines.some((l) => l.personId === f.staffId))!,
    run = page.getByRole('article', { name: `Payroll run ${r._id}`, exact: true });
  await run.getByText('View payroll sources', { exact: true }).click();
  await expect(run).toContainText('Ready');
  await expect(run).toContainText('PKR 100900.00');
  await run.getByText('Manage payroll draft', { exact: true }).click();
  await run.getByLabel('Payroll draft action', { exact: true }).selectOption('submit');
  await run
    .getByLabel('Payroll draft reason', { exact: true })
    .fill('Synthetic submit payroll for independent review');
  await run.getByRole('button', { name: 'Apply payroll draft action', exact: true }).click();
  await expect(run.locator('.state-badge').first()).toContainText('Submitted');
  await reviewer.getByRole('button', { name: 'Refresh salary and finance', exact: true }).click();
  await reviewer.getByRole('button', { name: 'Payroll runs', exact: true }).click();
  const review = reviewer.getByRole('article', { name: `Payroll run ${r._id}`, exact: true });
  await review.getByText('Review submitted payroll', { exact: true }).click();
  await review
    .getByLabel('Payroll review reason', { exact: true })
    .fill('Synthetic independent payroll source verification');
  await review.getByRole('button', { name: 'Record payroll review', exact: true }).click();
  await confirmReview(reviewer, 'Record payroll review');
  await expect(review.locator('.state-badge').first()).toContainText('Approved');
  await reviewer.close();
  await page.getByRole('button', { name: 'Refresh salary and finance', exact: true }).click();
  await run.getByText('Record payroll payment', { exact: true }).click();
  await run.getByLabel('Payroll payment date', { exact: true }).fill(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date()),
  );
  await run
    .getByLabel('Payroll payment DEMO reference', { exact: true })
    .fill(`DEMO-BROWSER-PAY-${f.prefix}`);
  await run
    .getByLabel('Payroll payment reason', { exact: true })
    .fill('Synthetic local salary payment recorded');
  await run.getByRole('button', { name: 'Record approved payroll paid', exact: true }).click();
  await confirmReview(page, 'Record approved payroll paid');
  await expect(run.locator('.state-badge').first()).toContainText('Paid');
  const line = (await view(page)).lines.find((l) => l.personId === f.staffId)!;
  const own = await browser.newPage({ baseURL: 'https://127.0.0.2:3444', ignoreHTTPSErrors: true });
  await signInDemo(own, f.staffLogin);
  await own.goto('/payroll');
  await expect(
    own.getByRole('article', { name: `Payslip ${line._id}`, exact: true }),
  ).toContainText('PKR 100900.00');
  await expect(
    own.getByRole('article', { name: `Payslip ${line._id}`, exact: true }),
  ).toContainText('Paid');
  expect((await own.request.get(`/api/payroll/payslips/${line._id}`)).status()).toBe(200);
  expect((await own.request.get('/api/payroll/summary')).status()).toBe(403);
  mkdirSync('../../docs/evidence/erp/phase10', { recursive: true });
  for (const width of [360, 390, 768, 1024, 1440]) {
    await own.setViewportSize({ width, height: 900 });
    expect(await own.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await own.screenshot({
      path: `../../docs/evidence/erp/phase10/payslip-${width}.png`,
      fullPage: true,
    });
  }
  await own.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
  expect(
    await own.evaluate(async () => {
      const axe = (
        window as unknown as { axe: { run: () => Promise<{ violations: { impact: string }[] }> } }
      ).axe;
      return (await axe.run()).violations.filter((v) => ['serious', 'critical'].includes(v.impact));
    }),
  ).toEqual([]);
  await own.close();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.other);
  expect((await page.request.get(`/api/payroll/payslips/${line._id}`)).status()).toBe(403);
});
test('Principal assigns and verifies replacements through the scoped API while Teacher claims delivery', async ({
  page,
  browser,
}) => {
  const f = fixture();
  async function post(actor: Page, suffix: string, data: object) {
    return actor.request.post('/api/payroll/replacements' + suffix, {
      headers: {
        origin: 'https://127.0.0.2:3444',
        'x-csrf-token': await csrfFor(actor),
        'idempotency-key': randomUUID(),
      },
      data,
    });
  }
  await signInDemo(page, f.assigner);
  await page.goto('/payroll');
  await expect(page).toHaveURL(/\/forbidden$/);
  expect((await page.request.get('/api/payroll/view')).status()).toBe(403);
  const response = await page.request.get('/api/payroll/replacements');
  expect(response.status()).toBe(200);
  const { affected } = (await response.json()).data as {
    affected: { absenceId: string; occurrenceId: string; candidates: { id: string }[] }[];
  };
  const lesson = affected.find((row) => row.occurrenceId === f.replacementLessonId);
  expect(lesson?.candidates.map((candidate) => candidate.id)).toContain(f.free);
  const assigned = await post(page, '', {
    absenceId: lesson!.absenceId,
    occurrenceId: f.replacementLessonId,
    teacherId: f.free,
    reason: 'Synthetic verified-absence replacement selection',
  });
  expect(assigned.status()).toBe(200);
  const { id } = (await assigned.json()).data as { id: string };
  const teacher = await browser.newPage({
    baseURL: 'https://127.0.0.2:3444',
    ignoreHTTPSErrors: true,
  });
  await signInDemo(teacher, f.freeLogin);
  await teacher.goto('/payroll');
  await teacher.getByRole('button', { name: 'Replacement teaching', exact: true }).click();
  const assignment = teacher.getByRole('article', { name: `Replacement ${id}`, exact: true });
  await expect(assignment).toContainText(
    'Delivered teaching requires independent verification before it can count toward pay.',
  );
  await teacher.getByRole('button', { name: /^Notifications \(/ }).click();
  await expect(teacher.getByRole('link', { name: /Replacement teaching/ })).toBeVisible();
  await teacher.getByRole('button', { name: /^Notifications \(/ }).click();
  await assignment
    .getByLabel(`Synthetic teaching evidence ${id}`, { exact: true })
    .fill('Synthetic taught the scheduled replacement with source evidence');
  await assignment
    .getByLabel(`Replacement delivery reason ${id}`, { exact: true })
    .fill('Synthetic delivered replacement teaching');
  await assignment
    .getByRole('button', { name: 'Claim delivered replacement', exact: true })
    .click();
  await expect(assignment.getByRole('heading')).toContainText('Claimed');
  await teacher.close();
  const current = await page.request.get('/api/payroll/replacements');
  expect(current.status()).toBe(200);
  const { assignments } = (await current.json()).data as {
    assignments: { id: string; state: string; version: number }[];
  };
  const claimed = assignments.find((row) => row.id === id);
  expect(claimed).toMatchObject({ state: 'Claimed' });
  const input = { version: claimed!.version, reason: 'Synthetic independent delivery review' };
  const selfReview = await post(page, `/${id}/verify`, input);
  expect(selfReview.status()).toBe(403);
  expect((await selfReview.json()).error.code).toBe('INDEPENDENT_VERIFIER_REQUIRED');

  const verifier = await browser.newPage({
    baseURL: 'https://127.0.0.2:3444',
    ignoreHTTPSErrors: true,
  });
  try {
    await signInDemo(verifier, f.verifier);
    const verified = await post(verifier, `/${id}/verify`, input);
    expect(verified.status()).toBe(200);
    const view = await verifier.request.get('/api/payroll/replacements');
    expect((await view.json()).data.assignments).toEqual(
      expect.arrayContaining([expect.objectContaining({ id, state: 'Verified' })]),
    );
  } finally {
    await verifier.close();
  }
});
test('private expense receipt is scanned, expense approved and paid, then returned funds reversed with independent review', async ({
  page,
  browser,
}) => {
  const f = fixture();
  await signInDemo(page, f.expenseClerk);
  await page.goto('/payroll');
  await page.getByRole('button', { name: 'Expenses', exact: true }).click();
  await page.getByText('Prepare an expense commitment', { exact: true }).click();
  await page.getByLabel('Expense PKR', { exact: true }).fill('123.45');
  await page
    .getByLabel('Synthetic expense category', { exact: true })
    .fill(`Synthetic Utilities ${f.prefix}`);
  await page.getByLabel('Synthetic vendor', { exact: true }).fill('Synthetic Local Vendor');
  await page.getByLabel('Expense local date', { exact: true }).fill('2026-10-19');
  await page
    .getByLabel('Expense proposal reason', { exact: true })
    .fill('Synthetic browser expense commitment');
  await page.getByRole('button', { name: 'Propose expense', exact: true }).click();
  await expect
    .poll(
      async () =>
        (
          (await (await page.request.get('/api/payroll/expenses')).json()).data.rows as {
            category: string;
          }[]
        ).filter((e) => e.category === `Synthetic Utilities ${f.prefix}`).length,
    )
    .toBe(1);
  const rows = (await (await page.request.get('/api/payroll/expenses')).json()).data.rows as {
    _id: string;
    category: string;
    reversalOf?: string;
  }[];
  const id = rows.find((e) => e.category === `Synthetic Utilities ${f.prefix}`)!._id,
    item = page.getByRole('article', { name: `Expense ${id}`, exact: true });
  await item.getByText('Private receipt evidence', { exact: true }).click();
  await item.getByLabel('Synthetic private text file', { exact: true }).setInputFiles({
    name: 'expense.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Synthetic local expense receipt only'),
  });
  await item.getByRole('button', { name: 'Upload into quarantine', exact: true }).click();
  await expect(item).toContainText('Quarantined / Pending');
  await item.getByRole('button', { name: 'Scan synthetic text', exact: true }).click();
  const href = await item
    .getByRole('link', { name: 'Download expense.txt', exact: true })
    .getAttribute('href');
  expect((await page.request.get(href!)).status()).toBe(200);
  const reviewer = await browser.newPage({
    baseURL: 'https://127.0.0.2:3444',
    ignoreHTTPSErrors: true,
  });
  await signInDemo(reviewer, f.expenseReviewer);
  await reviewer.goto('/payroll');
  await reviewer.getByRole('button', { name: 'Expenses', exact: true }).click();
  const approval = reviewer.getByRole('article', { name: `Expense ${id}`, exact: true });
  await approval.getByText('Review expense', { exact: true }).click();
  await approval
    .getByLabel('Expense review reason', { exact: true })
    .fill('Synthetic reviewed private receipt and commitment');
  await approval.getByRole('button', { name: 'Record expense review', exact: true }).click();
  await confirmReview(reviewer, 'Record expense review');
  await expect(approval.locator('.state-badge').first()).toContainText('Approved');
  await page.getByRole('button', { name: 'Refresh salary and finance', exact: true }).click();
  await item.getByText('Record expense payment', { exact: true }).click();
  await item.getByLabel('Expense payment date', { exact: true }).fill('2026-10-20');
  await item
    .getByLabel('Expense payment DEMO reference', { exact: true })
    .fill(`DEMO-BROWSER-EXP-${f.prefix}`);
  await item
    .getByLabel('Expense payment reason', { exact: true })
    .fill('Synthetic local expense payment');
  await item.getByRole('button', { name: 'Record approved expense paid', exact: true }).click();
  await confirmReview(page, 'Record approved expense paid');
  await expect(item.locator('.state-badge').first()).toContainText('Paid');
  await item.getByText('Propose linked expense reversal', { exact: true }).click();
  await item.getByLabel('Expense reversal code', { exact: true }).selectOption('ReturnedFunds');
  await item.getByLabel('Expense reversal date', { exact: true }).fill('2026-10-20');
  await item
    .getByLabel('Returned funds DEMO reference', { exact: true })
    .fill(`DEMO-BROWSER-RETURN-${f.prefix}`);
  await item
    .getByLabel('Expense reversal reason', { exact: true })
    .fill('Synthetic returned funds recorded for correction');
  await item.getByRole('button', { name: 'Propose expense reversal', exact: true }).click();
  await expect
    .poll(
      async () =>
        (
          (await (await page.request.get('/api/payroll/expenses')).json()).data.rows as {
            reversalOf?: string;
          }[]
        ).filter((e) => e.reversalOf === id).length,
    )
    .toBe(1);
  const reversal = (
    (await (await page.request.get('/api/payroll/expenses')).json()).data.rows as {
      _id: string;
      reversalOf?: string;
    }[]
  ).find((e) => e.reversalOf === id)!._id;
  await reviewer.getByRole('button', { name: 'Refresh salary and finance', exact: true }).click();
  const reverse = reviewer.getByRole('article', { name: `Expense ${reversal}`, exact: true });
  await reverse.getByText('Review expense', { exact: true }).click();
  await reverse
    .getByLabel('Expense review reason', { exact: true })
    .fill('Synthetic independently verified returned funds');
  await reverse.getByRole('button', { name: 'Record expense review', exact: true }).click();
  await confirmReview(reviewer, 'Record expense review');
  await expect(approval.locator('.state-badge').first()).toContainText('Reversed');
  const s = (await (await reviewer.request.get('/api/payroll/summary')).json()).data as {
    cashOpening: string;
    cashChange: string;
    cashClosing: string;
  };
  expect(BigInt(s.cashOpening) + BigInt(s.cashChange)).toBe(BigInt(s.cashClosing));
  await reviewer.close();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.other);
  expect((await page.request.get(href!)).status()).toBe(403);
});
