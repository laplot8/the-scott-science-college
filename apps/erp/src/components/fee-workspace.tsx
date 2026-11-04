'use client';
import { Fragment } from 'react';
import { ClerkFeeLedger, clerkTotalLabel } from './clerk-records';
import type { feeView } from '@/server/fees/service';
import { pkr, toMinor } from '@/server/finance/money';
import { Field, Save, Feedback, safeForm, useDomainAction } from './domain-forms';
import { useDomainView } from './use-domain-view';
import { SearchField, useWorkspaceFilters } from './workspace-filters';
import { StatusBadge } from './status-badge';
type View = Awaited<ReturnType<typeof feeView>>;
export function FeeWorkspace({
  csrf,
  actions,
  userId,
  officePresentation = false,
}: {
  csrf: string;
  actions: string[];
  userId: string;
  officePresentation?: boolean;
}) {
  const { query, setQuery, values, update } = useWorkspaceFilters([
      'studentId',
      'studentSearch',
      'studentPage',
      'planPage',
      'approvalPage',
      'from',
      'to',
    ]),
    view = useDomainView<View>('fees', `view${query}`),
    action = useDomainAction('fees', csrf);
  const prepare = actions.includes('finance.prepare'),
    review = actions.includes('finance.approve');
  const officeView = officePresentation && view.data?.office === true;
  const Frame = officePresentation ? 'div' : Fragment;
  function catalogPage(field: 'studentPage' | 'planPage' | 'approvalPage', page: number) {
    const next = new URLSearchParams(query.replace(/^\?/, ''));
    next.set(field, String(page));
    setQuery(`?${next}`);
  }
  function pager(
    label: string,
    field: 'studentPage' | 'planPage' | 'approvalPage',
    value: { page: number; total: number },
  ) {
    return (
      <div className="actions" aria-label={`${label} pages`}>
        <button
          type="button"
          disabled={view.loading || value.page <= 1}
          onClick={() => catalogPage(field, value.page - 1)}
        >
          Previous {label} page
        </button>
        <span>
          Page {value.page} · {value.total} permitted matches
        </span>
        <button
          type="button"
          disabled={view.loading || value.page * 50 >= value.total}
          onClick={() => catalogPage(field, value.page + 1)}
        >
          Next {label} page
        </button>
      </div>
    );
  }
  async function send(path: string, data: unknown) {
    const result = await action.run(path, data);
    if (result) view.reload();
    return result;
  }
  function ledgers() {
    if (!view.data) return null;
    return (
      <>
        <h2>Student ledgers and receipts</h2>
        {!view.data.accounts.length && <p>No accounts match this view.</p>}
        {view.data.accounts.map((a) => (
          <article
            className={officeView ? 'clerk-ledger' : undefined}
            key={a.studentId}
            aria-label={`Fee ledger ${a.studentId}`}
          >
            {officeView ? (
              <ClerkFeeLedger account={a} />
            ) : (
              <>
                <h3>{a.name}</h3>
                <p>
                  Outstanding {pkr(a.totals.outstanding)} · overdue {pkr(a.totals.overdue)}
                </p>
                {a.charges.map((c) => (
                  <div key={c.id}>
                    <p>
                      Charge {c.id} · billed {pkr(c.amount)} · remaining {pkr(c.outstanding)} · due{' '}
                      {c.due}
                      {c.voided ? ' · Voided' : ''}
                    </p>
                  </div>
                ))}
                {!a.charges.length && <p>No billed charges in the selected due period.</p>}
                <ul>
                  {a.entries.map((e) => (
                    <li key={e.id}>
                      {e.date} · {e.kind} · {pkr(e.amount)} · {e.id}
                      {e.originalId ? ` reverses ${e.originalId}` : ''}
                    </li>
                  ))}
                </ul>
                <ul>
                  {a.receipts.map((r) => (
                    <li key={r.id}>
                      <a href={`/api/fees/${r.id}/receipt`}>Download {r.number}</a>
                      {r.reversed ? ' · Refunded / reversed' : ''}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {prepare && (
              <>
                <details>
                  <summary>Record payment with exact allocations</summary>
                  {officeView && (
                    <p>
                      For {a.name} · student record ID {a.studentId}. Use the charge IDs shown in
                      this account. Enter one charge ID and PKR amount per line, separated by |. Use
                      at most two decimal places; review the allocation amounts and payment total
                      before confirming.
                    </p>
                  )}
                  <form
                    {...safeForm}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const d = new FormData(e.currentTarget);
                      try {
                        await send('payments', {
                          studentId: a.studentId,
                          date: d.get('date'),
                          reference: d.get('reference'),
                          amount: toMinor(String(d.get('amount'))),
                          allocations: String(d.get('allocations'))
                            .split('\n')
                            .filter(Boolean)
                            .map((line) => {
                              const [chargeId, amount] = line.split('|');
                              return {
                                chargeId: chargeId.trim(),
                                amount: toMinor(amount?.trim() ?? ''),
                              };
                            }),
                          reason: d.get('reason'),
                        });
                      } catch (err) {
                        action.setError((err as Error).message);
                      }
                    }}
                  >
                    <Field name="date" label={`Payment date ${a.studentId}`} type="date" required />
                    <Field
                      name="reference"
                      label={`Payment DEMO reference ${a.studentId}`}
                      required
                    />
                    <Field name="amount" label={`Payment PKR ${a.studentId}`} required />
                    <Field
                      name="allocations"
                      label={`Charge UUID | PKR amount per line ${a.studentId}`}
                    >
                      <textarea name="allocations" required />
                    </Field>
                    <Field name="reason" label={`Payment reason ${a.studentId}`} required />
                    <Save busy={action.busy} confirm="Record payment and receipt">
                      Record payment and receipt
                    </Save>
                  </form>
                </details>
                <details>
                  <summary>Propose concession, scholarship or linked reversal</summary>
                  <form
                    {...safeForm}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const d = new FormData(e.currentTarget);
                      try {
                        await send('adjustments', {
                          studentId: a.studentId,
                          kind: d.get('kind'),
                          ...(d.get('chargeId') ? { chargeId: d.get('chargeId') } : {}),
                          ...(d.get('originalId') ? { originalId: d.get('originalId') } : {}),
                          amount: toMinor(String(d.get('amount'))),
                          reason: d.get('reason'),
                        });
                      } catch (err) {
                        action.setError((err as Error).message);
                      }
                    }}
                  >
                    <Field name="kind" label={`Adjustment type ${a.studentId}`}>
                      <select name="kind">
                        {[
                          'Concession',
                          'Scholarship',
                          'Adjustment',
                          'Refund',
                          'VoidCharge',
                          'ReverseCredit',
                        ].map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                    </Field>
                    <Field name="chargeId" label={`Charge UUID for credit ${a.studentId}`} />
                    <Field
                      name="originalId"
                      label={`Original event UUID for full reversal ${a.studentId}`}
                    />
                    <Field name="amount" label={`Adjustment PKR ${a.studentId}`} required />
                    <Field name="reason" label={`Adjustment reason ${a.studentId}`} required />
                    <Save busy={action.busy}>Propose fee adjustment</Save>
                  </form>
                </details>
              </>
            )}
          </article>
        ))}
      </>
    );
  }
  function accountTotals() {
    if (!view.data) return null;
    return (
      <dl className="summary-grid">
        {Object.entries(view.data.totals).map(([key, value]) => (
          <div key={key}>
            <dt>{officeView ? clerkTotalLabel(key) : key}</dt>
            <dd>{pkr(value)}</dd>
          </div>
        ))}
      </dl>
    );
  }
  if (!actions.includes('fees.read'))
    return <p role="status">Fee account permission is required.</p>;
  return (
    <Frame {...(officePresentation ? { className: 'clerk-experience clerk-fees' } : {})}>
      <Feedback error={action.error || view.error} message={action.message} />
      <form
        {...safeForm}
        onSubmit={(e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget),
            q = new URLSearchParams();
          for (const k of ['studentId', 'studentSearch', 'from', 'to'])
            if (d.get(k)) q.set(k, String(d.get(k)));
          setQuery(`?${q}`);
        }}
      >
        <h2>{officeView ? 'Find student fees and receipts' : 'Outstanding and due-period view'}</h2>
        {officeView && (
          <p className="clerk-guide">
            Find a student by name, code or record ID. Check their record ID before recording money.
          </p>
        )}

        {view.data?.office && (
          <SearchField
            name="studentSearch"
            label="Search fee student name, code or ID"
            value={values.get('studentSearch') ?? ''}
            onValue={(v) => update({ studentSearch: v, studentPage: 1 })}
          />
        )}
        {prepare && (
          <Field name="studentId" label="Fee account filter">
            <select
              name="studentId"
              key={values.get('studentId') ?? ''}
              defaultValue={values.get('studentId') ?? ''}
            >
              <option value="">Displayed office account page</option>
              {view.data?.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {officeView ? `${s.name} · ${s.id}` : s.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field
          key={`from:${values.get('from')}`}
          name="from"
          label="Due from"
          type="date"
          defaultValue={values.get('from') ?? ''}
        />
        <Field
          key={`to:${values.get('to')}`}
          name="to"
          label="Due through"
          type="date"
          defaultValue={values.get('to') ?? ''}
        />
        <Save busy={view.loading}>Apply due filters</Save>
      </form>
      {view.loading && <p role="status">Loading reconciled fee accounts…</p>}
      {view.data && (!officePresentation || (!view.loading && !view.error)) && (
        <>
          <p>{view.data.basis}</p>
          {view.data.catalog && pager('student', 'studentPage', view.data.catalog.students)}
          {!officeView && accountTotals()}
          {officeView && (
            <>
              {ledgers()}
              <h2>Displayed account-page totals</h2>
              {accountTotals()}
            </>
          )}
          {prepare && (
            <>
              <details>
                <summary>Prepare a versioned synthetic fee plan</summary>
                <form
                  {...safeForm}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const d = new FormData(e.currentTarget);
                    try {
                      await send('plans', {
                        code: d.get('code'),
                        name: d.get('name'),
                        start: d.get('start'),
                        end: d.get('end'),
                        components: String(d.get('components'))
                          .split('\n')
                          .filter(Boolean)
                          .map((line) => {
                            const [label, amount] = line.split('|');
                            return { label: label.trim(), amount: toMinor(amount?.trim() ?? '') };
                          }),
                        syntheticOnly: true,
                        paymentsAuthorized: d.get('paymentsAuthorized') === 'on',
                        reason: d.get('reason'),
                      });
                    } catch (err) {
                      action.setError((err as Error).message);
                    }
                  }}
                >
                  <Field name="code" label="Fee plan DEMO code" required />
                  <Field name="name" label="Synthetic fee plan name" required />
                  <Field name="start" label="Fee effective start" type="date" required />
                  <Field name="end" label="Fee effective end (exclusive)" type="date" required />
                  <Field
                    name="components"
                    label="Fee components: one Synthetic label | PKR amount per line"
                  >
                    <textarea
                      name="components"
                      required
                      placeholder="Synthetic Tuition | 1000.00"
                    />
                  </Field>
                  <label className="check">
                    <input type="checkbox" name="paymentsAuthorized" />
                    Authorize synthetic payment recording against this plan after independent review
                  </label>
                  <Field name="reason" label="Fee plan proposal reason" required />
                  <Save busy={action.busy}>Propose fee plan</Save>
                </form>
              </details>
              <details>
                <summary>Post an authorized charge</summary>
                <form
                  {...safeForm}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const d = new FormData(e.currentTarget);
                    void send('charges', Object.fromEntries(d));
                  }}
                >
                  <Field name="studentId" label="Charge student">
                    <select name="studentId" required>
                      {view.data.students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {officeView ? `${s.name} · ${s.id}` : s.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field name="planId" label="Approved fee plan">
                    <select name="planId" required>
                      {view.data.plans.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name} v{p.version} · {p.start}–{p.end}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {view.data.catalog && pager('plan', 'planPage', view.data.catalog.plans)}
                  <Field name="date" label="Charge date" type="date" required />
                  <Field name="due" label="Charge due date" type="date" required />
                  <Field name="period" label="Billing period identity date" type="date" required />
                  <Field name="reason" label="Charge posting reason" required />
                  <Save busy={action.busy} confirm="Post approved charge">
                    Post approved charge
                  </Save>
                </form>
              </details>
            </>
          )}
          {view.data.office && (
            <>
              <h2>Proposed adjustments and plan approvals</h2>
              {view.data.catalog && pager('approval', 'approvalPage', view.data.catalog.approvals)}
              {!view.data.approvals.length && <p>No financial proposals recorded.</p>}
              {view.data.approvals.map((q) => (
                <article key={q._id} aria-label={`Fee proposal ${q._id}`}>
                  <h3>
                    {q.kind} · <StatusBadge value={q.state} />
                  </h3>
                  <p>
                    Proposal {q._id} · version {q.version}
                  </p>
                  <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {JSON.stringify(q.payload, null, 2)}
                  </pre>
                  {q.reason && <p>Decision: {q.reason}</p>}
                  {review && q.state === 'Pending' && q.proposerId !== userId && (
                    <form
                      {...safeForm}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const d = new FormData(e.currentTarget);
                        void send(`${q._id}/review`, {
                          version: q.version,
                          decision: d.get('decision'),
                          reason: d.get('reason'),
                        });
                      }}
                    >
                      <Field name="decision" label={`Fee review decision ${q._id}`}>
                        <select name="decision">
                          <option>Approved</option>
                          <option>Rejected</option>
                          <option>Returned</option>
                          <option>Cancelled</option>
                        </select>
                      </Field>
                      <Field name="reason" label={`Fee review reason ${q._id}`} required />
                      <Save busy={action.busy} confirm="Record fee review">
                        Record fee review
                      </Save>
                    </form>
                  )}
                  {q.proposerId === userId && q.state === 'Pending' && (
                    <p>A different authorized Principal must decide this proposal.</p>
                  )}
                </article>
              ))}
            </>
          )}
          {!officeView && ledgers()}
        </>
      )}
      <button type="button" disabled={view.loading} onClick={view.reload}>
        Refresh fee account
      </button>
    </Frame>
  );
}
