import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AnchorHTMLAttributes } from 'react';
import { ClerkRecordSummary, ClerkFeeLedger } from '@/components/clerk-records';
import { DashboardWorkspace } from '@/components/dashboard-workspace';
import { RegistryWorkspace } from '@/components/registry-workspace';
import { FeeWorkspace } from '@/components/fee-workspace';
import { FeePaymentForm, FeeAdjustmentForm, feeAccountState } from '@/components/fee-account-forms';
import { pkr } from '@/server/finance/money';
import { financeLabel } from '@/components/finance-presentation';
import {
  clerkAccount,
  clerkDashboard,
  clerkDay,
  clerkRegistry,
  clerkFees,
} from '../presentation/clerk-fixtures';
const source = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  loading: false,
  error: '',
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('next/link', () => ({
  default: ({
    prefetch: _prefetch,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { prefetch?: boolean }) => {
    void _prefetch;
    return <a {...props} />;
  },
}));
vi.mock('@/components/use-domain-view', () => ({
  useDomainView: (area: string) => ({
    data: source.data[area],
    loading: source.loading,
    error: source.error,
    reload: vi.fn(),
  }),
}));
const html = (node: React.ReactNode) => renderToStaticMarkup(node);
function reset() {
  source.data = {};
  source.loading = false;
  source.error = '';
}
describe('Clerk record presentation uses exact authorized identity fields', () => {
  it('distinguishes similar names using institutional IDs and source record IDs', () => {
    const records = clerkRegistry().rows;
    const a = html(<ClerkRecordSummary record={records[0]} />),
      b = html(<ClerkRecordSummary record={records[1]} />);
    expect(records[0].name).toBe(records[1].name);
    expect(a).toContain('DEMO-STUDENT-001');
    expect(b).toContain('DEMO-STUDENT-002');
    expect(a).toContain(records[0].id);
    expect(b).toContain(records[1].id);
    expect(a).toContain('Record version');
    expect(a).toContain('Linked ERP account ID');
  });
  it('does not invent verification, linked accounts or unknown private fields', () => {
    const record = {
      ...clerkRegistry().rows[1],
      version: undefined,
      privateNote: 'SYNTHETIC DO NOT DISPLAY',
    };
    const markup = html(<ClerkRecordSummary record={record} />);
    expect(markup).not.toContain('Linked ERP account ID');
    expect(markup).not.toContain('Record version');
    expect(markup).not.toContain('Verified');
    expect(markup).not.toContain('SYNTHETIC DO NOT DISPLAY');
  });
  it('distinguishes directory matches and keeps the create form behind its action', () => {
    reset();
    source.data = { registry: clerkRegistry() };
    const markup = html(
      <RegistryWorkspace csrf="synthetic-only" manage guardian={false} rosterAllowed={false} />,
    );
    for (const record of clerkRegistry().rows) {
      expect(markup).toContain(record.name);
      expect(markup).toContain(record.code);
      expect(markup).toContain(
        `aria-describedby="record-name-${record.id} record-code-${record.id}"`,
      );
    }
    expect(markup).toContain('>Add student</button>');
    expect(markup).toContain('>Edit</button>');
    expect(markup).toContain('>History</button>');
    expect(markup).toContain('role="columnheader"');
    expect(markup).not.toMatch(/name="reason"|name="code"/);
    expect(markup).toContain('action="/api/identity/form-unavailable"');
  });
  it('does not add manage/guardian/roster tools to a read-only composition', () => {
    reset();
    source.data = { registry: clerkRegistry() };
    const markup = html(
      <RegistryWorkspace
        csrf="synthetic-only"
        manage={false}
        guardian={false}
        rosterAllowed={false}
      />,
    );
    for (const forbidden of [
      'Create record',
      'Add student',
      '>Edit</button>',
      '>History</button>',
      'Store guardian record',
      'Load roster',
      'Enroll student',
    ])
      expect(markup).not.toContain(forbidden);
  });
});
describe('Clerk financial presentation never recalculates or relabels source amounts', () => {
  it('retains source balances, every charge/event amount, identities and reversal links', () => {
    const account = clerkFees().accounts[0],
      before = JSON.stringify(account),
      markup = html(<ClerkFeeLedger account={account} />);
    expect(markup).toContain('<dt>Outstanding</dt><dd>PKR 600.00</dd>');
    expect(markup).toContain('<dt>Overdue</dt><dd>PKR 600.00</dd>');
    for (const charge of account.charges)
      for (const value of [
        charge.id,
        pkr(charge.amount),
        pkr(charge.outstanding),
        charge.date,
        charge.due,
        charge.period,
        charge.planId,
      ])
        expect(markup).toContain(value);
    for (const event of account.entries)
      for (const value of [
        event.id,
        financeLabel(event.kind),
        pkr(event.amount),
        event.date,
        ...(event.originalId ? [event.originalId] : []),
      ])
        expect(markup).toContain(value);
    expect(JSON.stringify(account)).toBe(before);
  });
  it('distinguishes recorded payments, refunded/reversed receipts, voided charges and Pending proposals', () => {
    reset();
    source.data = { fees: clerkFees() };
    const ledger = html(<ClerkFeeLedger account={clerkFees().accounts[0]} />);
    expect(ledger).toContain('Recorded payment');
    expect(ledger).toContain('Refunded / reversed');
    expect(ledger).toContain('Voided');
    expect(ledger).toContain('Refund');
    expect(ledger).not.toContain('>Pending<');
    expect(ledger).not.toContain('>Paid<');
    const full = html(
      <FeeWorkspace
        csrf="synthetic-only"
        actions={clerkAccount().actions}
        userId={clerkAccount().id}
        officePresentation
      />,
    );
    expect(full).toContain('Plans &amp; approvals');
    expect(full).not.toContain('<pre');
    expect(full).not.toContain('Record fee review</button>');
  });
  it('preserves exact receipt URLs, numbers and payment IDs without inventing revised receipts', () => {
    const account = clerkFees().accounts[0],
      markup = html(<ClerkFeeLedger account={account} />);
    for (const receipt of account.receipts) {
      expect(markup).toContain(`/api/fees/${receipt.id}/receipt`);
      expect(markup).toContain(receipt.number);
      expect(markup).toContain(receipt.paymentId);
    }
    expect(markup).not.toContain('Revised receipt');
  });
  it('does not call zero balances paid or create a receipt for empty records', () => {
    const markup = html(<ClerkFeeLedger account={clerkFees().accounts[1]} />);
    expect(markup).toContain('<dt>Outstanding</dt><dd>PKR 0.00</dd>');
    expect(markup).toContain('No receipts in the returned account view.');
    expect(markup).not.toContain('>Paid<');
    expect(markup).not.toContain('/receipt"');
  });
  it('preserves maximum, zero, negative and non-round-cent amounts through the original bigint formatter', () => {
    for (const amount of ['999999999999999', '0', '-12345', '100001']) {
      const account = clerkFees().accounts[0];
      account.totals.outstanding = amount;
      account.charges[0].amount = amount;
      account.entries[0].amount = amount;
      const markup = html(<ClerkFeeLedger account={account} />);
      expect(markup).toContain(pkr(amount));
    }
  });
  it('keeps exact scoped charge options, native required fields and payment confirmation', () => {
    const account = clerkFees().accounts[0];
    const props = { account, send: vi.fn(), error: vi.fn(), busy: false };
    const markup = html(
      <>
        <FeePaymentForm {...props} />
        <FeeAdjustmentForm {...props} />
      </>,
    );
    for (const name of [
      'date',
      'reference',
      'amount',
      'charge-0',
      'reason',
      'chargeId',
      'originalId',
    ])
      expect(markup).toContain(`name="${name}"`);
    expect(markup).not.toContain('name="allocation-0"');
    expect(markup).toContain('Split payment');
    for (const label of [
      'Review Record payment and receipt',
      'Keep editing',
      'Confirm Record payment and receipt',
      'Propose fee adjustment',
    ])
      expect(markup).toContain(label);
    for (const charge of account.charges.filter(
      (charge) => !charge.voided && BigInt(charge.outstanding) > 0n,
    ))
      expect(markup).toContain(`value="${charge.id}"`);
    expect(markup).toContain('required=""');
    expect(markup).not.toContain('Charge UUID | PKR amount per line');
  });
  it('shows work areas and disambiguates same-name accounts without preopening a form', () => {
    reset();
    const data = clerkFees();
    source.data = { fees: data };
    const markup = html(
      <FeeWorkspace
        csrf="synthetic-only"
        actions={clerkAccount().actions}
        userId={clerkAccount().id}
      />,
    );
    expect(markup).toContain('Payments &amp; receipts');
    expect(markup).toContain('Concessions &amp; adjustments');
    expect(markup).toContain('View account');
    for (const account of data.accounts)
      expect(markup).toContain(`fee-reference-${account.studentId}`);
    expect(markup).not.toContain('Record payment and receipt');
    expect(markup).not.toContain('Prepare a versioned synthetic fee plan');
  });
  it('distinguishes overdue, settled and no active charges from confirmed payment', () => {
    const [account, empty] = clerkFees().accounts;
    expect(feeAccountState(empty)).toBe('No active charges');
    expect(feeAccountState(account)).toBe('Overdue');
    account.totals.overdue = '0';
    expect(feeAccountState(account)).toBe('Balance due');
    account.totals.outstanding = '0';
    expect(feeAccountState(account)).toBe('Balance settled');
  });
  it('withholds sensitive fee content without the real read grant and during Clerk loading/error states', () => {
    reset();
    source.data = { fees: clerkFees() };
    expect(
      html(
        <FeeWorkspace
          csrf="synthetic-only"
          actions={[]}
          userId={clerkAccount().id}
          officePresentation
        />,
      ),
    ).not.toContain('Fee ledger');
    for (const state of ['loading', 'error']) {
      source.loading = state === 'loading';
      source.error = state === 'error' ? 'Synthetic denied' : '';
      const markup = html(
        <FeeWorkspace
          csrf="synthetic-only"
          actions={clerkAccount().actions}
          userId={clerkAccount().id}
          officePresentation
        />,
      );
      expect(markup).not.toContain('View account');
      expect(markup).not.toContain('PKR 600.00');
    }
  });
  it('does not turn own-scope DTOs into office ledgers or review authority', () => {
    reset();
    const data = clerkFees();
    data.office = false;
    data.plans = [];
    data.approvals = [];
    data.catalog = null;
    source.data = { fees: data };
    const markup = html(
      <FeeWorkspace
        csrf="synthetic-only"
        actions={['fees.read']}
        userId={clerkAccount().id}
        officePresentation
      />,
    );
    expect(markup).toContain('My fee account');
    expect(markup).not.toContain('Fees work areas');
    expect(markup).not.toContain('Record payment with exact allocations');
    expect(markup).not.toContain('Proposed adjustments and plan approvals');
  });
});
describe('Clerk daily tasks preserve grant-selected destinations', () => {
  it('puts registry and fees first without adding or dropping source links', () => {
    reset();
    const data = clerkDashboard();
    source.data = { dashboard: data };
    const markup = html(
      <DashboardWorkspace roles={['Clerk']} actions={clerkAccount().actions} today={clerkDay} />,
    );
    const task = markup.match(/<section class="dashboard-tasks"[\s\S]*?<\/section>/)?.[0] ?? '';
    const links = [...task.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    expect(links.slice(0, 2)).toEqual(['/registry', '/fees']);
    expect(links.sort()).toEqual([...data.journeys.map((j) => j.href), '/account'].sort());
    expect(markup).toContain('Activity &amp; follow-up');
    expect(task).toContain('>Students</span>');
  });
  it('does not infer registry or fee links from a role name alone', () => {
    reset();
    const data = clerkDashboard();
    data.journeys = [];
    source.data = { dashboard: data };
    const markup = html(<DashboardWorkspace roles={['Clerk']} actions={[]} today={clerkDay} />);
    expect(markup).not.toContain('>Students</span>');
    expect(markup).not.toContain('href="/registry"');
    expect(markup).not.toContain('href="/fees"');
  });
  it('uses financially reconciled synthetic example values without asserting real college balances', () => {
    const data = clerkFees(),
      t = data.totals;
    expect(
      BigInt(t.billed) -
        BigInt(t.voided) -
        BigInt(t.collected) +
        BigInt(t.refunded) -
        BigInt(t.waived),
    ).toBe(BigInt(t.outstanding));
    expect(data.syntheticOnly).toBe(true);
    expect(data.accounts[0].name).toContain('Synthetic');
  });
});
