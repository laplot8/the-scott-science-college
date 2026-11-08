import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PrincipalFeeStatus, PrincipalFeeStatusShortcut } from '@/components/principal-fee-status';
import { feeStudentSearchResponse, paymentStatusResponse } from '@/server/fees/status-contract';

const studentId = '65a1d63d-792a-4f90-8a52-e7bb63b456dd';
const period = '2026-11-01';

describe('Principal fee status presentation contract', () => {
  it('server-renders only the search form and starts on the current month', () => {
    const html = renderToStaticMarkup(<PrincipalFeeStatus today="2026-11-06" />);
    expect(html).toContain('Choose the fee period');
    expect(html).toContain('Fee period start');
    expect(html).toContain('Student name or code');
    expect(html).toContain(`value="${period}"`);
    expect(html).toContain('disabled');
    expect(html).not.toMatch(/<table|studentId|fee-status-badge|No charge|PKR/);
  });

  it('keeps fee controls out of the default markup until the shortcut opens the drawer', () => {
    const html = renderToStaticMarkup(<PrincipalFeeStatusShortcut today="2026-11-06" />);
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('Student fee status');
    expect(html).toContain('aria-labelledby=');
    expect(html).not.toMatch(/<form|<input|<table|<dialog[^>]*\sopen/);
  });

  it.each(['Paid', 'Unpaid', 'Partial', 'SettledByCredit', 'NoCharge'])(
    'accepts %s with only student ID and period',
    (status) => {
      const data = { studentId, period, status };
      expect(paymentStatusResponse.parse(data)).toEqual(data);
      expect(paymentStatusResponse.safeParse({ ...data, amount: '87654321' }).success).toBe(false);
    },
  );

  it('refuses missing or unknown statuses and unexpected student fields', () => {
    expect(paymentStatusResponse.safeParse({ studentId, period }).success).toBe(false);
    expect(paymentStatusResponse.safeParse({ studentId, period, status: 'Pending' }).success).toBe(
      false,
    );
    const row = { studentId, name: 'Synthetic Test Student', code: 'DEMO-TEST' };
    expect(feeStudentSearchResponse.parse({ period, rows: [row], more: false }).rows).toEqual([
      row,
    ]);
    expect(
      feeStudentSearchResponse.safeParse({
        period,
        rows: [{ ...row, outstanding: '87654321' }],
        more: false,
      }).success,
    ).toBe(false);
  });
});
