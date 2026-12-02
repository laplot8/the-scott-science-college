'use client';

import { useRef, useState } from 'react';
import { ClerkFeeLedger, clerkTotalLabel } from './clerk-records';
import type { feeView } from '@/server/fees/service';
import { Field, Save, Feedback, safeForm, useDomainAction } from './domain-forms';
import { useDomainView } from './use-domain-view';
import { SearchField, useWorkspaceFilters } from './workspace-filters';
import { RegistryDrawer } from './registry-directory';
import {
  FinanceAreas,
  FinanceBadge,
  FinanceDisclosure,
  FinanceMoney,
  financeLabel,
} from './finance-presentation';
import { FeeAdjustmentForm, FeePaymentForm, feeAccountState } from './fee-account-forms';
import { toMinor, pkr } from '@/server/finance/money';

type View = Awaited<ReturnType<typeof feeView>>;
const areas = [
  { id: 'accounts', label: 'Fee accounts', icon: '/registry' },
  { id: 'payments', label: 'Payments & receipts', icon: '/fees' },
  { id: 'plans', label: 'Plans & approvals', icon: '/reports' },
  { id: 'adjustments', label: 'Concessions & adjustments', icon: '/account' },
] as const;
type Area = (typeof areas)[number]['id'];
type AccountArea = Exclude<Area, 'plans'>;
const statuses = ['Overdue', 'Balance due', 'Balance settled', 'No active charges'];

function ProposalDetails({
  proposal,
  student,
}: {
  proposal: View['approvals'][number];
  student?: string;
}) {
  const data = proposal.payload;
  return (
    <>
      {'components' in data ? (
        <>
          <p>
            Effective {data.start} through {data.end} (end exclusive)
          </p>
          <p>{data.paymentsAuthorized ? 'Payment recording requested' : 'Charge-only plan'}</p>
          <FinanceMoney
            entries={data.components.map((item, index) => [
              `${index + 1}. ${item.label}`,
              item.amount,
            ])}
          />
        </>
      ) : (
        <>
          {student && <p>{student}</p>}
          <FinanceMoney entries={[[financeLabel(data.kind), data.amount]]} />
        </>
      )}
      <FinanceDisclosure title="Proposal and audit details">
        <dl className="finance-audit">
          <div>
            <dt>Proposal ID</dt>
            <dd>{proposal._id}</dd>
          </div>
          <div>
            <dt>Version</dt>
            <dd>{proposal.version}</dd>
          </div>
          <div>
            <dt>Proposer ID</dt>
            <dd>{proposal.proposerId}</dd>
          </div>
          {proposal.reviewerId && (
            <div>
              <dt>Reviewer ID</dt>
              <dd>{proposal.reviewerId}</dd>
            </div>
          )}
          {proposal.resultId && (
            <div>
              <dt>Result ID</dt>
              <dd>{proposal.resultId}</dd>
            </div>
          )}
          {'components' in data ? (
            <>
              <div>
                <dt>Plan code</dt>
                <dd>{data.code}</dd>
              </div>
              <div>
                <dt>Proposal reason</dt>
                <dd>{data.reason}</dd>
              </div>
              <div>
                <dt>Scope</dt>
                <dd>Synthetic demonstration</dd>
              </div>
            </>
          ) : (
            <>
              <div>
                <dt>Student record ID</dt>
                <dd>{data.studentId}</dd>
              </div>
              {data.chargeId && (
                <div>
                  <dt>Charge ID</dt>
                  <dd>{data.chargeId}</dd>
                </div>
              )}
              {data.originalId && (
                <div>
                  <dt>Original event ID</dt>
                  <dd>{data.originalId}</dd>
                </div>
              )}
              <div>
                <dt>Proposal reason</dt>
                <dd>{data.reason}</dd>
              </div>
            </>
          )}
          {proposal.reason && (
            <div>
              <dt>Decision reason</dt>
              <dd>{proposal.reason}</dd>
            </div>
          )}
        </dl>
      </FinanceDisclosure>
    </>
  );
}

export function FeeWorkspace({
  csrf,
  actions,
  userId,
}: {
  csrf: string;
  actions: string[];
  userId: string;
  officePresentation?: boolean;
}) {
  const { query, values, update } = useWorkspaceFilters([
    'studentId',
    'studentSearch',
    'studentPage',
    'planPage',
    'approvalPage',
    'from',
    'to',
  ]);
  const canRead = actions.includes('fees.read');
  const view = useDomainView<View>('fees', `view${query}`, canRead);
  const action = useDomainAction('fees', csrf);
  const [active, setActive] = useState<Area>('accounts');
  const [status, setStatus] = useState('');
  const [selected, select] = useState<{ id: string; area: AccountArea } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const response = view.error ? null : view.data;
  const data = view.loading ? null : response;
  const office = response?.office === true;
  const prepare = office && actions.includes('finance.prepare');
  const review = office && actions.includes('finance.approve');
  const selectedAccount =
    office && selected
      ? data?.accounts.find((account) => account.studentId === selected.id)
      : undefined;

  async function send(path: string, body: unknown) {
    const result = await action.run(path, body);
    if (result) view.reload();
    return result;
  }
  function pager(
    label: string,
    field: 'studentPage' | 'planPage' | 'approvalPage',
    value: { page: number; total: number },
  ) {
    if (value.page === 1 && value.total <= 50) return null;
    return (
      <div className="actions finance-pagination" aria-label={`${label} pages`}>
        <button
          className="secondary"
          type="button"
          disabled={view.loading || value.page <= 1}
          onClick={() => update({ [field]: value.page - 1 })}
        >
          Previous {label} page
        </button>
        <span>
          Page {value.page} · {value.total} permitted matches
        </span>
        <button
          className="secondary"
          type="button"
          disabled={view.loading || value.page * 50 >= value.total}
          onClick={() => update({ [field]: value.page + 1 })}
        >
          Next {label} page
        </button>
      </div>
    );
  }
  if (!canRead) return <p role="status">Fee account permission is required.</p>;
  const accounts =
    data?.accounts.filter((account) => !status || feeAccountState(account) === status) ?? [];
  const duplicateStudent = (name: string) =>
    (data?.students.filter((student) => student.name === name).length ?? 0) > 1;
  const visibleArea = office ? active : 'accounts';
  const areaTitle = areas.find((area) => area.id === visibleArea)?.label;
  const proposals =
    data?.approvals.filter(({ kind }) =>
      visibleArea === 'plans' ? kind === 'FeePlan' : kind === 'FeeAdjustment',
    ) ?? [];

  return (
    <div className="finance-premium">
      {office && (
        <FinanceAreas
          areas={areas.filter(
            (area) =>
              area.id !== 'adjustments' ||
              prepare ||
              review ||
              response.approvals.some((p) => p.kind === 'FeeAdjustment'),
          )}
          active={visibleArea}
          label="Fees work areas"
          onSelect={(area) => {
            setActive(area);
            setStatus('');
            action.setError('');
          }}
        />
      )}
      {!selected && <Feedback error={action.error || view.error} message={action.message} />}
      {view.loading && <p role="status">Loading reconciled fee accounts…</p>}
      {!view.loading && view.error && (
        <button type="button" className="secondary" onClick={view.reload}>
          Retry fee accounts
        </button>
      )}
      {response && (
        <section className="finance-panel">
          <div className="finance-heading">
            <div>
              <p className="finance-kicker">
                {office ? 'Student finance' : 'Student self-service'}
              </p>
              <h2>{office ? areaTitle : 'My fee account'}</h2>
            </div>
            <button type="button" className="secondary" onClick={view.reload}>
              Refresh fee account
            </button>
          </div>
          {visibleArea !== 'plans' && (
            <>
              <form
                className="finance-filters"
                aria-label="Filter fee accounts"
                {...safeForm}
                onSubmit={(e) => {
                  e.preventDefault();
                  const d = new FormData(e.currentTarget);
                  const from = String(d.get('from') ?? '');
                  const to = String(d.get('to') ?? '');
                  if (from && to && from > to) {
                    action.setError('The due-through date must be on or after the start date.');
                    return;
                  }
                  action.setError('');
                  update({
                    studentId: String(d.get('studentId') ?? ''),
                    studentSearch: String(d.get('studentSearch') ?? ''),
                    from,
                    to,
                    studentPage: 1,
                  });
                }}
              >
                {office && (
                  <SearchField
                    name="studentSearch"
                    label="Search fee student name, code or ID"
                    value={values.get('studentSearch') ?? ''}
                    onValue={(v) => update({ studentSearch: v, studentPage: 1 })}
                  />
                )}
                {office && (
                  <Field name="studentId" label="Fee account filter">
                    <select
                      name="studentId"
                      key={values.get('studentId') ?? ''}
                      defaultValue={values.get('studentId') ?? ''}
                    >
                      <option value="">All students on this page</option>
                      {data?.students.map((student) => (
                        <option key={student.id} value={student.id}>
                          {student.name}
                          {duplicateStudent(student.name) ? ` · ${student.id}` : ''}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <FinanceDisclosure title="Filter by charge due date">
                  <div className="finance-fields">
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
                  </div>
                </FinanceDisclosure>
                <Save busy={view.loading}>Apply due filters</Save>
              </form>
              {data && (
                <>
                  {office && visibleArea === 'accounts' && (
                    <div className="finance-heading">
                      <p>
                        {accounts.length} of {data.accounts.length} accounts on this page
                      </p>
                      <Field name="balanceState" label="Balance status on this page">
                        <select value={status} onChange={(e) => setStatus(e.target.value)}>
                          <option value="">All balances</option>
                          {statuses.map((item) => (
                            <option key={item}>{item}</option>
                          ))}
                        </select>
                      </Field>
                    </div>
                  )}
                  {!accounts.length && (
                    <p className="finance-empty">No accounts match this view.</p>
                  )}
                  <div className="finance-list">
                    {accounts.map((account) =>
                      office ? (
                        <article
                          className="finance-record"
                          key={account.studentId}
                          aria-label={`Fee account for ${account.name}`}
                        >
                          <div className="finance-heading">
                            <h3>{account.name}</h3>
                            <FinanceBadge value={feeAccountState(account)} />
                          </div>
                          {duplicateStudent(account.name) && (
                            <p
                              className="finance-record-reference"
                              id={`fee-reference-${account.studentId}`}
                            >
                              Student record ID · {account.studentId}
                            </p>
                          )}
                          {visibleArea === 'payments' ? (
                            <p>{account.receipts.length} recorded receipts in this view</p>
                          ) : (
                            <FinanceMoney
                              entries={[
                                ['Outstanding', account.totals.outstanding],
                                ['Overdue', account.totals.overdue],
                              ]}
                            />
                          )}
                          <button
                            type="button"
                            className="secondary"
                            aria-label={`${visibleArea === 'payments' ? 'Open payments' : visibleArea === 'adjustments' && prepare ? 'Open adjustments' : 'View account'} for ${account.name}`}
                            aria-describedby={
                              duplicateStudent(account.name)
                                ? `fee-reference-${account.studentId}`
                                : undefined
                            }
                            onClick={() => {
                              action.setError('');
                              select({ id: account.studentId, area: visibleArea });
                            }}
                          >
                            {visibleArea === 'payments'
                              ? 'Open payments'
                              : visibleArea === 'adjustments' && prepare
                                ? 'Open adjustments'
                                : 'View account'}
                          </button>
                        </article>
                      ) : (
                        <article className="finance-record" key={account.studentId}>
                          <ClerkFeeLedger account={account} />
                        </article>
                      ),
                    )}
                  </div>
                  {data.catalog && pager('student', 'studentPage', data.catalog.students)}
                  {visibleArea === 'accounts' && (
                    <FinanceDisclosure
                      title={office ? 'Displayed account-page totals' : 'My due-period totals'}
                    >
                      <FinanceMoney
                        entries={Object.entries(data.totals).map(([key, value]) => [
                          clerkTotalLabel(key),
                          value,
                        ])}
                      />
                      <p>{data.basis}</p>
                    </FinanceDisclosure>
                  )}
                </>
              )}
            </>
          )}
          {visibleArea === 'plans' && office && data && (
            <>
              {prepare && (
                <div className="finance-tools">
                  <details className="finance-task">
                    <summary>Prepare a versioned synthetic fee plan</summary>
                    <form
                      className="finance-form"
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
                                return {
                                  label: label.trim(),
                                  amount: toMinor(amount?.trim() ?? ''),
                                };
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
                      <Field
                        name="end"
                        label="Fee effective end (exclusive)"
                        type="date"
                        required
                      />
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
                        Authorize synthetic payment recording against this plan after independent
                        review
                      </label>
                      <Field name="reason" label="Fee plan proposal reason" required />
                      <Save busy={action.busy}>Propose fee plan</Save>
                    </form>
                  </details>
                  <details className="finance-task">
                    <summary>Post an authorized charge</summary>
                    <form
                      className="finance-form"
                      {...safeForm}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const d = new FormData(e.currentTarget);
                        void send('charges', Object.fromEntries(d));
                      }}
                    >
                      <Field name="studentId" label="Charge student">
                        <select name="studentId" required>
                          {data.students.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                              {duplicateStudent(s.name) ? ` · ${s.id}` : ''}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field name="planId" label="Approved fee plan">
                        <select name="planId" required>
                          {data.plans.map((p) => (
                            <option key={p._id} value={p._id}>
                              {p.name} v{p.version} · {p.start}–{p.end}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field name="date" label="Charge date" type="date" required />
                      <Field name="due" label="Charge due date" type="date" required />
                      <Field
                        name="period"
                        label="Billing period identity date"
                        type="date"
                        required
                      />
                      <Field name="reason" label="Charge posting reason" required />
                      <Save busy={action.busy} confirm="Post approved charge">
                        Post approved charge
                      </Save>
                    </form>
                  </details>
                </div>
              )}
              <h3>Approved fee plans</h3>
              {data.catalog && pager('plan', 'planPage', data.catalog.plans)}
              {!data.plans.length && (
                <p className="finance-empty">No approved fee plans in this view.</p>
              )}
              {data.plans.map((plan) => (
                <article key={plan._id} className="finance-record">
                  <div className="finance-heading">
                    <h4>{plan.name}</h4>
                    <FinanceBadge value="Approved" />
                  </div>
                  <p>
                    {plan.start} through {plan.end} (end exclusive) · Version {plan.version}
                  </p>
                  <FinanceDisclosure title="Plan components and references">
                    <ul className="finance-audit-list">
                      {plan.components.map((part, index) => (
                        <li key={index}>
                          {part.label} · {pkr(part.amount)}
                        </li>
                      ))}
                    </ul>
                    <p>
                      Plan {plan.code} · {plan._id}
                    </p>
                    <p>
                      {plan.paymentsAuthorized
                        ? 'Payment recording authorized'
                        : 'Charge-only plan'}
                    </p>
                  </FinanceDisclosure>
                </article>
              ))}
            </>
          )}
          {office && data && (visibleArea === 'plans' || visibleArea === 'adjustments') && (
            <div className="finance-list">
              <div className="finance-heading">
                <h3>{visibleArea === 'plans' ? 'Plan proposals' : 'Adjustment proposals'}</h3>
                <p>
                  {proposals.filter((proposal) => proposal.state === 'Pending').length} pending on
                  this proposal page
                </p>
              </div>
              {data.catalog && pager('approval', 'approvalPage', data.catalog.approvals)}
              {!proposals.length && (
                <p className="finance-empty">No matching proposals on this page.</p>
              )}
              {proposals.map((proposal) => {
                const p = proposal.payload;
                const name = 'components' in p ? p.name : financeLabel(p.kind);
                return (
                  <article
                    key={proposal._id}
                    aria-label={`Fee proposal ${proposal._id}`}
                    className="finance-record"
                  >
                    <div className="finance-heading">
                      <h4>{name}</h4>
                      <FinanceBadge value={proposal.state} />
                    </div>
                    <ProposalDetails
                      proposal={proposal}
                      student={
                        'studentId' in p
                          ? data.accounts.find((account) => account.studentId === p.studentId)?.name
                          : undefined
                      }
                    />
                    {review && proposal.state === 'Pending' && proposal.proposerId !== userId && (
                      <FinanceDisclosure title="Review fee proposal">
                        <form
                          className="finance-form"
                          {...safeForm}
                          onSubmit={(e) => {
                            e.preventDefault();
                            const d = new FormData(e.currentTarget);
                            void send(`${proposal._id}/review`, {
                              version: proposal.version,
                              decision: d.get('decision'),
                              reason: d.get('reason'),
                            });
                          }}
                        >
                          <Field name="decision" label="Fee review decision">
                            <select name="decision">
                              <option>Approved</option>
                              <option>Rejected</option>
                              <option>Returned</option>
                              <option>Cancelled</option>
                            </select>
                          </Field>
                          <Field name="reason" label="Fee review reason" required />
                          <Save busy={action.busy} confirm="Record fee review">
                            Record fee review
                          </Save>
                        </form>
                      </FinanceDisclosure>
                    )}
                    {proposal.proposerId === userId && proposal.state === 'Pending' && (
                      <p>Awaiting a different authorized reviewer.</p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
      {selected && (
        <RegistryDrawer
          dialog={dialog}
          title={
            selected.area === 'payments'
              ? 'Payment and receipts'
              : selected.area === 'adjustments'
                ? 'Concessions and adjustments'
                : 'Student fee account'
          }
          busy={action.busy}
          onClose={() => {
            select(null);
            action.setError('');
          }}
        >
          <Feedback error={action.error || view.error} message={action.message} />
          {view.loading && <p role="status">Refreshing this account…</p>}
          {!selectedAccount && !view.loading && !view.error && (
            <p className="finance-empty">This account is unavailable in the current view.</p>
          )}
          {selectedAccount && (
            <>
              {selected.area !== 'accounts' && (
                <div>
                  <h3>{selectedAccount.name}</h3>
                  <p className="finance-record-reference">
                    Student record ID · {selectedAccount.studentId}
                  </p>
                </div>
              )}
              {prepare && selected.area === 'payments' && (
                <FinanceDisclosure title="Record a payment">
                  <FeePaymentForm
                    key={selectedAccount.studentId}
                    account={selectedAccount}
                    send={send}
                    error={action.setError}
                    busy={action.busy}
                  />
                </FinanceDisclosure>
              )}
              {prepare && selected.area === 'adjustments' && (
                <FinanceDisclosure title="Propose concession, scholarship or linked reversal">
                  <FeeAdjustmentForm
                    account={selectedAccount}
                    send={send}
                    error={action.setError}
                    busy={action.busy}
                  />
                </FinanceDisclosure>
              )}
              <ClerkFeeLedger account={selectedAccount} />
            </>
          )}
        </RegistryDrawer>
      )}
    </div>
  );
}
