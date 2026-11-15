import { test, expect } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { signInDemo, confirmReview, type DemoLogin } from './helpers';
test('Clerk prepares, Owner Finance approves, exact partial payment produces an own-only receipt and responsive ledger', async ({
  page,
  browser,
}) => {
  const f = (
    JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8')) as {
      fees: {
        clerk: DemoLogin;
        reviewer: DemoLogin;
        student: DemoLogin;
        other: DemoLogin;
        studentId: string;
        prefix: string;
      };
    }
  ).fees;
  await signInDemo(page, f.clerk);
  await page.getByRole('link', { name: 'Fees & receipts', exact: true }).click();
  await page.getByLabel('Search fee student name, code or ID', { exact: true }).fill(f.prefix);
  await page.getByRole('button', { name: 'Apply due filters', exact: true }).click();
  await page.getByRole('button', { name: 'Plans & approvals', exact: true }).click();
  await page.getByText('Prepare a versioned synthetic fee plan', { exact: true }).click();
  await page.getByLabel('Fee plan DEMO code', { exact: true }).fill(`DEMO-BROWSER-${f.prefix}`);
  await page
    .getByLabel('Synthetic fee plan name', { exact: true })
    .fill(`Synthetic Browser Fee ${f.prefix}`);
  await page.getByLabel('Fee effective start', { exact: true }).fill('2026-01-01');
  await page.getByLabel('Fee effective end (exclusive)', { exact: true }).fill('2027-01-01');
  await page
    .getByLabel('Fee components: one Synthetic label | PKR amount per line', { exact: true })
    .fill('Synthetic Tuition | 1000.01\nSynthetic Lab | 100.02');
  await page
    .getByLabel('Authorize synthetic payment recording against this plan after independent review')
    .check();
  await page
    .getByLabel('Fee plan proposal reason', { exact: true })
    .fill('Synthetic browser independently reviewed fee policy');
  await page.getByRole('button', { name: 'Propose fee plan', exact: true }).click();
  await expect(page.getByText('Saved with audit history.', { exact: true })).toBeVisible();
  const proposals = (await (await page.request.get('/api/fees/view')).json()).data.approvals as {
    _id: string;
    payload: { code?: string };
  }[];
  const proposal = proposals.find((p) => p.payload.code === `DEMO-BROWSER-${f.prefix}`)!;
  const reviewer = await browser.newPage({
    baseURL: 'https://127.0.0.2:3444',
    ignoreHTTPSErrors: true,
  });
  await signInDemo(reviewer, f.reviewer);
  await reviewer.goto('/fees');
  await reviewer.getByRole('button', { name: 'Plans & approvals', exact: true }).click();
  const review = reviewer.getByRole('article', {
    name: `Fee proposal ${proposal._id}`,
    exact: true,
  });
  await review.getByText('Review fee proposal', { exact: true }).click();
  await review
    .getByLabel('Fee review reason', { exact: true })
    .fill('Synthetic independent fee authorization');
  await review.getByRole('button', { name: 'Record fee review', exact: true }).click();
  await confirmReview(reviewer, 'Record fee review');
  await expect(review.locator('.state-badge')).toHaveText('Approved');
  await reviewer.close();
  await page.getByRole('button', { name: 'Refresh fee account', exact: true }).click();
  await page.getByText('Post an authorized charge', { exact: true }).click();
  await page.getByLabel('Charge student', { exact: true }).selectOption(f.studentId);
  await page
    .getByLabel('Approved fee plan', { exact: true })
    .selectOption({ label: `Synthetic Browser Fee ${f.prefix} v1 · 2026-01-01–2027-01-01` });
  await page.getByLabel('Charge date', { exact: true }).fill('2026-04-01');
  await page.getByLabel('Charge due date', { exact: true }).fill('2026-04-10');
  await page.getByLabel('Billing period identity date', { exact: true }).fill('2026-04-01');
  await page
    .getByLabel('Charge posting reason', { exact: true })
    .fill('Synthetic browser fee billing');
  await page.getByRole('button', { name: 'Post approved charge', exact: true }).click();
  const chargeDialog = page.getByRole('dialog', {
    name: 'Review Post approved charge',
    exact: true,
  });
  await expect(chargeDialog).toBeVisible();
  await expect(
    chargeDialog.getByRole('button', { name: 'Keep editing', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(
    chargeDialog.getByRole('button', { name: 'Confirm Post approved charge', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    chargeDialog.getByRole('button', { name: 'Keep editing', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(chargeDialog).not.toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Post approved charge', exact: true }),
  ).toBeFocused();
  expect(
    (await (await page.request.get(`/api/fees/view?studentId=${f.studentId}`)).json()).data
      .accounts[0].charges,
  ).toHaveLength(0);
  await page.getByRole('button', { name: 'Post approved charge', exact: true }).click();
  await chargeDialog.getByRole('button', { name: 'Keep editing', exact: true }).click();
  expect(
    (await (await page.request.get(`/api/fees/view?studentId=${f.studentId}`)).json()).data
      .accounts[0].charges,
  ).toHaveLength(0);
  await page.getByRole('button', { name: 'Post approved charge', exact: true }).press('Enter');
  await confirmReview(page, 'Post approved charge');
  await page.getByRole('button', { name: 'Payments & receipts', exact: true }).click();
  const account = (await (await page.request.get(`/api/fees/view?studentId=${f.studentId}`)).json())
    .data.accounts[0] as { name: string; charges: { id: string }[] };
  await page
    .getByRole('button', { name: `Open payments for ${account.name}`, exact: true })
    .and(page.locator(`button[aria-describedby="fee-reference-${f.studentId}"]`))
    .click();
  const ledger = page.getByRole('dialog', { name: 'Payment and receipts', exact: true });
  await expect(ledger).toContainText('PKR 1100.03');
  await ledger.getByText('Record payment with exact allocations', { exact: true }).click();
  await ledger.getByLabel('Payment date', { exact: true }).fill('2026-04-02');
  await ledger.getByLabel('Payment DEMO reference', { exact: true }).fill(`DEMO-RCPT-${f.prefix}`);
  await ledger.getByLabel('Payment total (PKR)', { exact: true }).fill('400.01');
  await ledger.getByLabel('Charge 1', { exact: true }).selectOption(account.charges[0].id);
  await ledger.getByLabel('Allocated amount 1 (PKR)', { exact: true }).fill('400.01');
  await ledger.getByLabel('Payment reason', { exact: true }).fill('Synthetic receipt collection');
  await ledger.getByRole('button', { name: 'Record payment and receipt', exact: true }).click();
  await expect(
    page.getByRole('dialog', { name: 'Review Record payment and receipt', exact: true }),
  ).toContainText('400.01');
  await confirmReview(page, 'Record payment and receipt');
  await expect(
    ledger.getByRole('definition').filter({ hasText: 'PKR 700.02' }).first(),
  ).toBeVisible();
  const href = await ledger.getByRole('link', { name: /Download DEMO-R-/ }).getAttribute('href');
  await ledger.getByRole('button', { name: 'Close record panel', exact: true }).click();
  const own = await browser.newPage({ baseURL: 'https://127.0.0.2:3444', ignoreHTTPSErrors: true });
  await signInDemo(own, f.student);
  await own.goto('/fees');
  await expect(own.getByRole('heading', { name: 'My fee account', exact: true })).toBeVisible();
  await expect(own.getByRole('navigation', { name: 'Fees work areas' })).toHaveCount(0);
  expect((await own.request.get(href!)).status()).toBe(200);
  mkdirSync('../../docs/evidence/erp/phase09', { recursive: true });
  for (const width of [360, 390, 768, 1024, 1440]) {
    await own.setViewportSize({ width, height: 900 });
    expect(await own.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await own.screenshot({
      path: `../../docs/evidence/erp/phase09/ledger-${width}.png`,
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
  expect((await page.request.get(href!)).status()).toBe(403);
});
