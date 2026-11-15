import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FinanceBadge, FinanceMoney } from '@/components/finance-presentation';
import { KhataBalances } from '@/components/payroll-presentation';

describe('Finance displays the exact source amounts and basis', () => {
  it('formats signed and maximum amounts as exact PKR', () => {
    const markup = renderToStaticMarkup(
      <FinanceMoney
        entries={[
          ['Negative', '-100001'],
          ['Maximum', '999999999999999'],
          ['Zero', '0'],
        ]}
      />,
    );
    expect(markup).toContain('-PKR 1000.01');
    expect(markup).toContain('PKR 9999999999999.99');
    expect(markup).toContain('PKR 0.00');
  });

  it('renders cash flows, expenses and closing obligations as separate source fields', () => {
    const markup = renderToStaticMarkup(
      <KhataBalances
        summary={{
          basis: 'Synthetic transaction-date source',
          cashOpening: '-1',
          cashChange: '122',
          cashClosing: '121',
          feesCollected: '10011',
          feesRefunded: '341',
          salaryPaid: '331',
          expensePaid: '7751',
          expenseRecovered: '12',
          receivable: '444',
          payrollPayable: '552',
          expensePayable: '553',
          payrollAccrual: '111',
          expenseAccrual: '-112',
        }}
      />,
    );
    expect(markup).toContain('<dt>Opening cash</dt><dd>-PKR 0.01</dd>');
    expect(markup).toContain('<dt>Closing cash</dt><dd>PKR 1.21</dd>');
    expect(markup).toContain('<dt>Expenses paid</dt><dd>PKR 77.51</dd>');
    expect(markup).toContain('<dt>Operating expense</dt><dd>-PKR 1.12</dd>');
    expect(markup).toContain('<dt>Payroll payable</dt><dd>PKR 5.52</dd>');
    expect(markup).not.toMatch(/cashOpening|expenseAccrual|payrollPayable|<pre/);
  });

  it('gives readiness and attendance states readable labels', () => {
    expect(renderToStaticMarkup(<FinanceBadge value="PolicyPending" />)).toContain(
      'Policy pending',
    );
    expect(renderToStaticMarkup(<FinanceBadge value="Paid" />)).toContain('state-positive');
  });
});
