import type { feeView } from '@/server/fees/service';
import { pkr } from '@/server/finance/money';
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
// No financial inference: all amounts, identities, states and order come directly from the DTO.
export function ClerkFeeLedger({ account: a }: { account: Account }) {
  return (
    <>
      <h3>{a.name}</h3>
      <p className="clerk-record-id">Student record ID: {a.studentId}</p>
      <p>
        Outstanding {pkr(a.totals.outstanding)} · overdue {pkr(a.totals.overdue)}
      </p>
      <nav className="clerk-account-sections" aria-label={`Fee account sections ${a.studentId}`}>
        <a href={`#clerk-receipts-${a.studentId}`}>Receipts</a>
        <a href={`#clerk-charges-${a.studentId}`}>Charges</a>
        <a href={`#clerk-events-${a.studentId}`}>Ledger events</a>
      </nav>
      <h4 id={`clerk-receipts-${a.studentId}`} tabIndex={-1}>
        Payment receipts
      </h4>
      <p>
        A recorded payment is distinct from a pending proposal. Receipt status below is supplied by
        the ledger; an empty or zero balance does not establish payment confirmation.
      </p>
      {a.receipts.length ? (
        <ul className="clerk-record-list">
          {a.receipts.map((receipt) => (
            <li key={receipt.id}>
              <a href={`/api/fees/${receipt.id}/receipt`}>Download {receipt.number}</a>
              <p>{receipt.reversed ? 'Refunded / reversed' : 'Recorded payment'}</p>
              <p className="clerk-record-id">
                Receipt ID: {receipt.id} · Payment event ID: {receipt.paymentId}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p>No receipts in the returned account view.</p>
      )}
      <h4 id={`clerk-charges-${a.studentId}`} tabIndex={-1}>
        Charges in the selected due period
      </h4>
      {a.charges.length ? (
        <ul className="clerk-record-list">
          {a.charges.map((c) => (
            <li key={c.id}>
              <p>
                <strong>Charge {c.id}</strong>
                {c.voided ? ' · Voided' : ''}
              </p>
              <dl className="clerk-facts">
                <div>
                  <dt>Billed</dt>
                  <dd>{pkr(c.amount)}</dd>
                </div>
                <div>
                  <dt>Remaining</dt>
                  <dd>{pkr(c.outstanding)}</dd>
                </div>
                <div>
                  <dt>Charge date</dt>
                  <dd>{c.date}</dd>
                </div>
                <div>
                  <dt>Due date</dt>
                  <dd>{c.due}</dd>
                </div>
                <div>
                  <dt>Billing period</dt>
                  <dd>{c.period}</dd>
                </div>
                <div>
                  <dt>Approved plan ID</dt>
                  <dd>{c.planId}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      ) : (
        <p>No billed charges in the selected due period.</p>
      )}
      <h4 id={`clerk-events-${a.studentId}`} tabIndex={-1}>
        Recorded ledger events
      </h4>
      {a.entries.length ? (
        <ul className="clerk-record-list">
          {a.entries.map((e) => (
            <li key={e.id}>
              <p>
                <strong className="clerk-entry-kind">{e.kind}</strong>{' '}
                <strong>{pkr(e.amount)}</strong> · {e.date}
              </p>
              <p>
                Event ID: {e.id}
                {e.originalId ? ` · reverses ${e.originalId}` : ''}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p>No ledger events in the returned account view.</p>
      )}
    </>
  );
}
