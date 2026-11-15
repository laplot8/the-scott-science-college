import type { feeView } from '@/server/fees/service';
import { pkr } from '@/server/finance/money';
import {
  FinanceBadge,
  FinanceDisclosure,
  FinanceMoney,
  financeLabel,
} from './finance-presentation';
type Account = Awaited<ReturnType<typeof feeView>>['accounts'][number];
export function clerkTotalLabel(key: string) {
  const labels: Record<string, string> = {
    billed: 'Billed',
    voided: 'Voided charges',
    collected: 'Collected',
    refunded: 'Refunded',
    waived: 'Waived',
    outstanding: 'Outstanding',
    overdue: 'Overdue',
  };
  return labels[key] ?? key;
}
export function ClerkRecordSummary({
  record: r,
}: {
  record: {
    id: string;
    code: string;
    name: string;
    kind: string;
    active: boolean;
    version?: number;
    [key: string]: unknown;
  };
}) {
  return (
    <aside className="clerk-selected-record" aria-label="Selected authorized registry record">
      <h3>Selected {r.kind === 'Student' ? 'student' : 'registry record'}</h3>
      <dl className="clerk-facts">
        <div>
          <dt>Name</dt>
          <dd>{r.name}</dd>
        </div>
        <div>
          <dt>Institutional identifier</dt>
          <dd>{r.code}</dd>
        </div>
        <div>
          <dt>Record ID</dt>
          <dd>{r.id}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{r.active ? 'Active' : 'Archived'}</dd>
        </div>
        {r.version !== undefined && (
          <div>
            <dt>Record version</dt>
            <dd>{r.version}</dd>
          </div>
        )}
        {typeof r.userId === 'string' && (
          <div>
            <dt>Linked ERP account ID</dt>
            <dd>{r.userId}</dd>
          </div>
        )}
        {typeof r.source === 'string' && (
          <div>
            <dt>Source</dt>
            <dd>{r.source}</dd>
          </div>
        )}
      </dl>
      <p>
        Check these identifiers before editing. The form below retains all available fields and
        requires a reason to save a change.
      </p>
    </aside>
  );
}
// All amounts and receipt states come from the selected account response.
export function ClerkFeeLedger({ account: a }: { account: Account }) {
  return (
    <div className="finance-ledger">
      <div className="finance-heading">
        <div>
          <p className="finance-kicker">Account statement</p>
          <h3>{a.name}</h3>
        </div>
      </div>
      <FinanceMoney
        entries={[
          ['Outstanding', a.totals.outstanding],
          ['Overdue', a.totals.overdue],
        ]}
      />
      <FinanceDisclosure title="Account reference">
        <p className="clerk-record-id">Student record ID: {a.studentId}</p>
      </FinanceDisclosure>
      <div className="finance-list">
        <h4>Charges in the selected due period</h4>
        {a.charges.length ? (
          a.charges.map((c) => (
            <article className="finance-record" key={c.id}>
              <div className="finance-heading">
                <strong>Due {c.due}</strong>
                <FinanceBadge
                  value={
                    c.voided
                      ? 'Voided'
                      : BigInt(c.outstanding) > 0n
                        ? 'Balance due'
                        : 'Balance settled'
                  }
                />
              </div>
              <p>Billing period {c.period}</p>
              <FinanceMoney
                entries={[
                  ['Billed', c.amount],
                  ['Remaining', c.outstanding],
                ]}
              />
              <FinanceDisclosure title="Charge reference">
                <dl className="finance-audit">
                  <div>
                    <dt>Charge ID</dt>
                    <dd>{c.id}</dd>
                  </div>
                  <div>
                    <dt>Charge date</dt>
                    <dd>{c.date}</dd>
                  </div>
                  <div>
                    <dt>Approved plan ID</dt>
                    <dd>{c.planId}</dd>
                  </div>
                </dl>
              </FinanceDisclosure>
            </article>
          ))
        ) : (
          <p className="finance-empty">No billed charges in the selected due period.</p>
        )}
      </div>
      <div className="finance-list">
        <h4>Payment receipts</h4>
        {a.receipts.length ? (
          a.receipts.map((receipt) => (
            <article className="finance-record" key={receipt.id}>
              <FinanceBadge value={receipt.reversed ? 'Refunded / reversed' : 'Recorded payment'} />
              <a className="finance-text-action" href={`/api/fees/${receipt.id}/receipt`}>
                Download {receipt.number}
              </a>
              <FinanceDisclosure title="Receipt references">
                <dl className="finance-audit">
                  <div>
                    <dt>Receipt ID</dt>
                    <dd>{receipt.id}</dd>
                  </div>
                  <div>
                    <dt>Payment event ID</dt>
                    <dd>{receipt.paymentId}</dd>
                  </div>
                </dl>
              </FinanceDisclosure>
            </article>
          ))
        ) : (
          <p className="finance-empty">No receipts in the returned account view.</p>
        )}
      </div>
      <FinanceDisclosure title="Recorded ledger events">
        {a.entries.length ? (
          <ul className="finance-audit-list">
            {a.entries.map((e) => (
              <li key={e.id}>
                <div className="finance-heading">
                  <strong>{financeLabel(e.kind)}</strong>
                  <span>
                    {pkr(e.amount)} · {e.date}
                  </span>
                </div>
                <FinanceDisclosure title="Event reference">
                  <p>
                    Event ID: {e.id}
                    {e.originalId ? ` · reverses ${e.originalId}` : ''}
                  </p>
                </FinanceDisclosure>
              </li>
            ))}
          </ul>
        ) : (
          <p>No ledger events in the returned account view.</p>
        )}
      </FinanceDisclosure>
    </div>
  );
}
