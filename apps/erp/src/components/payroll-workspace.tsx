'use client';
import type { ReactNode } from 'react';
import { useState, Fragment } from 'react';
import { staffSelfService, StaffPayslip } from './staff-presentation';
import type { payrollView } from '@/server/payroll/service';
import type { replacementView } from '@/server/payroll/replacements';
import type { expenseView, financialSummary } from '@/server/payroll/expenses';
import type { expenseFileRows } from '@/server/payroll/files';
import { pkr, toMinor } from '@/server/finance/money';
import { Field, Save, Feedback, safeForm, useDomainAction } from './domain-forms';
import { useDomainView } from './use-domain-view';
import { PrivateAttachments } from './private-attachments';
import { SearchField, useWorkspaceFilters } from './workspace-filters';
import { StatusBadge } from './status-badge';
type Send = (path: string, input: unknown) => Promise<unknown>;
function Form({
  children,
  build,
  path,
  send,
  busy,
  setError,
  button,
}: {
  children: ReactNode;
  build: (d: FormData) => unknown;
  path: string;
  send: Send;
  busy: boolean;
  setError: (s: string) => void;
  button: string;
}) {
  return (
    <form
      {...safeForm}
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await send(path, build(new FormData(e.currentTarget)));
        } catch (err) {
          setError((err as Error).message);
        }
      }}
    >
      {children}
      <Save busy={busy} confirm={/\/(?:pay|review|verify)$/.test(path) ? button : undefined}>
        {button}
      </Save>
    </form>
  );
}
function ReceiptFiles({ id, editable, csrf }: { id: string; editable: boolean; csrf: string }) {
  const f = useDomainView<Awaited<ReturnType<typeof expenseFileRows>>>(
    'payroll',
    `expenses/${id}/files`,
  );
  return (
    <>
      <Feedback error={f.error} message="" />
      {f.loading ? (
        <p role="status">Loading private receipts…</p>
      ) : (
        <PrivateAttachments
          area="payroll"
          uploadPath={`expenses/${id}/files`}
          files={f.data ?? []}
          editable={editable}
          csrf={csrf}
          reload={f.reload}
        />
      )}
    </>
  );
}
export function PayrollWorkspace({
  csrf,
  actions,
  userId,
  staffPresentation = false,
}: {
  csrf: string;
  actions: string[];
  userId: string;
  staffPresentation?: boolean;
}) {
  const office = actions.includes('payroll.office'),
    own = actions.includes('payroll.read'),
    canExpense = actions.includes('expense.read'),
    canReplacement = actions.includes('replacement.read'),
    canSummary = actions.includes('finance.summary');
  const staffView = staffPresentation && staffSelfService(actions, 'salary');
  const Frame = staffView ? 'div' : Fragment;
  const PayslipList = staffView ? 'div' : Fragment;
  const { values: employeeFilters, update: updateEmployee } = useWorkspaceFilters([
      'employeeSearch',
      'employeePage',
    ]),
    employeeSearch = employeeFilters.get('employeeSearch') ?? '',
    employeePage = Number(employeeFilters.get('employeePage') ?? 1);
  const pay = useDomainView<Awaited<ReturnType<typeof payrollView>>>(
      'payroll',
      `view?${new URLSearchParams({ employeeSearch, employeePage: String(employeePage) })}`,
      office || own,
    ),
    rep = useDomainView<Awaited<ReturnType<typeof replacementView>>>(
      'payroll',
      'replacements',
      canReplacement,
    ),
    expense = useDomainView<Awaited<ReturnType<typeof expenseView>>>(
      'payroll',
      'expenses',
      canExpense,
    );
  const [summaryFilter, setSummaryFilter] = useState(''),
    summary = useDomainView<Awaited<ReturnType<typeof financialSummary>>>(
      'payroll',
      `summary${summaryFilter}`,
      canSummary,
    ),
    a = useDomainAction('payroll', csrf);
  const reload = () => {
    pay.reload();
    rep.reload();
    expense.reload();
    summary.reload();
  };
  async function send(path: string, input: unknown) {
    if (path.endsWith('/draft-actions')) {
      const { kind, ...body } = input as { kind: string; version: number; reason: string };
      path = path.replace('/draft-actions', `/${kind}`);
      input = body;
    }
    const result = await a.run(path, input);
    if (result) reload();
    return result;
  }
  const common = { send, busy: a.busy, setError: a.setError };
  const form = (
    path: string,
    button: string,
    build: (d: FormData) => unknown,
    children: ReactNode,
  ) => (
    <Form key={path} {...common} path={path} button={button} build={build}>
      {children}
    </Form>
  );
  const reason = (label: string) => <Field name="reason" label={label} required />;
  if (!office && !own && !canExpense && !canReplacement)
    return <p role="status">Salary and finance permissions are required.</p>;
  return (
    <Frame {...(staffView ? { className: 'staff-experience staff-salary' } : {})}>
      <Feedback
        error={a.error || pay.error || rep.error || expense.error || summary.error}
        message={a.message}
      />
      {(pay.loading || rep.loading || expense.loading || summary.loading) && (
        <p role="status">Loading authorized HR and finance sources…</p>
      )}
      {office && pay.data && (
        <>
          <form
            {...safeForm}
            onSubmit={(e) => {
              e.preventDefault();
              updateEmployee({
                employeeSearch: String(new FormData(e.currentTarget).get('employeeSearch') ?? ''),
                employeePage: 1,
              });
            }}
          >
            <h2>Select employees</h2>
            <SearchField
              name="employeeSearch"
              label="Employee search (name, DEMO code or UUID)"
              value={employeeSearch}
              onValue={(value) => updateEmployee({ employeeSearch: value, employeePage: 1 })}
            />
            <Save busy={pay.loading}>Find payroll employees</Save>
          </form>
          <p>
            {pay.data.peopleTotal} matching employees · page {pay.data.employeePage} · 50 per page.
            Search before choosing a contract, adjustment or run.
          </p>
          <div className="actions">
            <button
              type="button"
              disabled={pay.loading || employeePage <= 1}
              onClick={() => updateEmployee({ employeePage: employeePage - 1 })}
            >
              Previous employee page
            </button>
            <button
              type="button"
              disabled={pay.loading || !pay.data.peopleHasNext}
              onClick={() => updateEmployee({ employeePage: employeePage + 1 })}
            >
              Next employee page
            </button>
          </div>
          <details>
            <summary>Propose synthetic salary contract version</summary>
            {form(
              'contracts',
              'Propose salary contract',
              (d) => ({
                personId: d.get('personId'),
                start: d.get('start'),
                end: d.get('end'),
                base: toMinor(String(d.get('base'))),
                allowances:
                  d.get('allowances') === '0' ? '0' : toMinor(String(d.get('allowances')), true),
                fixedDeduction:
                  d.get('fixedDeduction') === '0'
                    ? '0'
                    : toMinor(String(d.get('fixedDeduction')), true),
                attendanceRule: d.get('attendanceRule'),
                ...(d.get('absentDayDeduction')
                  ? {
                      absentDayDeduction:
                        d.get('absentDayDeduction') === '0'
                          ? '0'
                          : toMinor(String(d.get('absentDayDeduction')), true),
                    }
                  : {}),
                ...(d.get('extraLectureRate')
                  ? {
                      extraLectureRate:
                        d.get('extraLectureRate') === '0'
                          ? '0'
                          : toMinor(String(d.get('extraLectureRate')), true),
                    }
                  : {}),
                workDates: String(d.get('workDates'))
                  .split(/[\s,]+/)
                  .filter(Boolean),
                syntheticOnly: true,
                reason: d.get('reason'),
              }),
              <>
                <Field name="personId" label="Contract employee">
                  <select name="personId" required>
                    {pay.data.people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.kind}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field name="start" label="Contract effective start" type="date" required />
                <Field name="end" label="Contract effective end (exclusive)" type="date" required />
                <Field name="base" label="Monthly base PKR" required />
                <Field name="allowances" label="Monthly allowances PKR" defaultValue="0" required />
                <Field
                  name="fixedDeduction"
                  label="Fixed monthly deductions PKR"
                  defaultValue="0"
                  required
                />
                <Field name="attendanceRule" label="Synthetic attendance calculation">
                  <select name="attendanceRule">
                    <option>PolicyPending</option>
                    <option>NoDeduction</option>
                    <option>PerAbsentDay</option>
                  </select>
                </Field>
                <Field name="absentDayDeduction" label="Explicit absent-day deduction PKR" />
                <Field name="extraLectureRate" label="Verified extra-lecture PKR rate" />
                <Field
                  name="workDates"
                  label="Explicit synthetic work dates (YYYY-MM-DD, one per line)"
                >
                  <textarea name="workDates" required />
                </Field>
                {reason('Contract proposal reason')}
              </>,
            )}
          </details>
          <details>
            <summary>Propose salary increment, bonus or exceptional correction</summary>
            {form(
              'adjustments',
              'Propose salary adjustment',
              (d) => ({
                personId: d.get('personId'),
                periodStart: d.get('periodStart'),
                kind: d.get('kind'),
                amount: toMinor(String(d.get('amount'))),
                ...(d.get('originalLineId') ? { originalLineId: d.get('originalLineId') } : {}),
                reason: d.get('reason'),
              }),
              <>
                <Field name="personId" label="Salary adjustment employee">
                  <select name="personId">
                    {pay.data.people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  name="periodStart"
                  label="Adjustment payroll month start"
                  type="date"
                  required
                />
                <Field name="kind" label="Salary adjustment type">
                  <select name="kind">
                    <option>Bonus</option>
                    <option>Increment</option>
                    <option>Deduction</option>
                  </select>
                </Field>
                <Field name="amount" label="Salary adjustment PKR" required />
                <Field
                  name="originalLineId"
                  label="Original approved line UUID for exceptional correction"
                />
                {reason('Salary adjustment reason')}
              </>,
            )}
          </details>
          <details>
            <summary>Prepare verified monthly payroll</summary>
            {form(
              'runs',
              'Prepare payroll preview',
              (d) => ({
                start: d.get('start'),
                end: d.get('end'),
                personIds: d.getAll('personIds'),
                reason: d.get('reason'),
              }),
              <>
                <Field name="start" label="Payroll month start" type="date" required />
                <Field name="end" label="Payroll month end (exclusive)" type="date" required />
                <fieldset>
                  <legend>Employees in this payroll run</legend>
                  {pay.data.people.map((p) => (
                    <label className="check" key={p.id}>
                      <input type="checkbox" name="personIds" value={p.id} />
                      {p.name} · {p.id}
                    </label>
                  ))}
                </fieldset>
                {reason('Payroll preparation reason')}
              </>,
            )}
          </details>
          <h2>Salary proposal approvals</h2>
          {!pay.data.proposals.length && <p>No salary proposals recorded.</p>}
          {pay.data.proposals.map((q) => (
            <article key={q._id} aria-label={`Salary proposal ${q._id}`}>
              <h3>
                {q.kind} · <StatusBadge value={q.state} />
              </h3>
              <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {JSON.stringify(q.payload, null, 2)}
              </pre>
              {q.decisionReason && <p>Decision: {q.decisionReason}</p>}
              {q.state === 'Pending' && q.proposerId === userId && (
                <p>A different authorized Principal must review.</p>
              )}
              {q.state === 'Pending' &&
                q.proposerId !== userId &&
                actions.includes('payroll.review') &&
                form(
                  `proposals/${q._id}/review`,
                  'Record salary proposal review',
                  (d) => ({
                    version: q.version,
                    decision: d.get('decision'),
                    reason: d.get('reason'),
                  }),
                  <>
                    <Field name="decision" label={`Salary proposal decision ${q._id}`}>
                      <select name="decision">
                        <option>Approved</option>
                        <option>Rejected</option>
                        <option>Returned</option>
                      </select>
                    </Field>
                    {reason(`Salary proposal review reason ${q._id}`)}
                  </>,
                )}
            </article>
          ))}
          <h2>Payroll runs</h2>
          {!pay.data.runs.length && <p>No payroll runs prepared.</p>}
          {pay.data.runs.map((r) => (
            <article key={r._id} aria-label={`Payroll run ${r._id}`}>
              <h3>
                {r.start}–{r.end} · <StatusBadge value={r.state} />
              </h3>
              <p>
                Run {r._id} · v{r.version}
              </p>
              {r.lines.map((l) => (
                <div key={l.personId}>
                  <h4>
                    {l.name} · {l.status}
                  </h4>
                  <p>
                    Base {pkr(l.base)} + allowances {pkr(l.allowances)} − deductions{' '}
                    {pkr(l.deductions)} + verified extra teaching {pkr(l.extraBonus)} + approved
                    adjustments {pkr(l.adjustments)} = {pkr(l.total)}
                  </p>
                  <p>
                    Verified attendance sources:{' '}
                    {l.attendance.map((x) => `${x.date}: ${x.status} v${x.version}`).join('; ') ||
                      'None'}
                  </p>
                  {l.blockers.map((b) => (
                    <p key={b} role="status">
                      {b}
                    </p>
                  ))}
                </div>
              ))}
              {r.decisionReason && <p>Decision: {r.decisionReason}</p>}
              {r.state === 'Draft' &&
                r.proposerId === userId &&
                form(
                  `runs/${r._id}/draft-actions`,
                  'Apply payroll draft action',
                  (d) => ({ version: r.version, reason: d.get('reason'), kind: d.get('kind') }),
                  <>
                    <Field name="kind" label={`Payroll draft action ${r._id}`}>
                      <select name="kind">
                        <option value="refresh">Refresh verified sources</option>
                        <option value="submit">Submit for independent review</option>
                        <option value="void">Void unused draft</option>
                      </select>
                    </Field>
                    {reason(`Payroll draft reason ${r._id}`)}
                  </>,
                )}
              {r.state === 'Submitted' &&
                actions.includes('payroll.review') &&
                r.proposerId !== userId &&
                form(
                  `runs/${r._id}/review`,
                  'Record payroll review',
                  (d) => ({
                    version: r.version,
                    decision: d.get('decision'),
                    reason: d.get('reason'),
                  }),
                  <>
                    <Field name="decision" label={`Payroll review decision ${r._id}`}>
                      <select name="decision">
                        <option>Approved</option>
                        <option>Returned</option>
                        <option>Rejected</option>
                      </select>
                    </Field>
                    {reason(`Payroll review reason ${r._id}`)}
                  </>,
                )}
              {r.state === 'Approved' &&
                form(
                  `runs/${r._id}/pay`,
                  'Record approved payroll paid',
                  (d) => ({
                    version: r.version,
                    date: d.get('date'),
                    reference: d.get('reference'),
                    reason: d.get('reason'),
                  }),
                  <>
                    <Field
                      name="date"
                      label={`Payroll payment date ${r._id}`}
                      type="date"
                      required
                    />
                    <Field
                      name="reference"
                      label={`Payroll payment DEMO reference ${r._id}`}
                      required
                    />
                    {reason(`Payroll payment reason ${r._id}`)}
                  </>,
                )}
            </article>
          ))}
        </>
      )}
      {pay.data && (!staffView || (!pay.loading && !pay.error && !pay.data.office)) && (
        <>
          <h2>Approved salary status and payslips</h2>
          {staffView && (
            <p>
              These are your approved salary records. Approval is separate from payment: check Paid
              or Unpaid for each period.
            </p>
          )}
          {!(staffView ? pay.data.lines.filter((l) => l.ownerId === userId) : pay.data.lines)
            .length && <p>No approved payslip available.</p>}
          <PayslipList {...(staffView ? { className: 'staff-payslip-list' } : {})}>
            {(staffView ? pay.data.lines.filter((l) => l.ownerId === userId) : pay.data.lines).map(
              (l) => (
                <article key={l._id} aria-label={`Payslip ${l._id}`}>
                  {staffView ? (
                    <StaffPayslip line={l} userId={userId} />
                  ) : (
                    <>
                      <h3>
                        {l.name} · {l.start}
                      </h3>
                      <p>
                        {l.paymentStatus} · {pkr(l.total)}
                      </p>
                      <a href={`/api/payroll/payslips/${l._id}`}>
                        Download approved payslip {l._id}
                      </a>
                    </>
                  )}
                </article>
              ),
            )}{' '}
          </PayslipList>
        </>
      )}
      {rep.data && (
        <>
          <h2>Verified absences and replacement teaching</h2>
          {rep.data.office &&
            rep.data.affected.map((o) => (
              <article key={o.occurrenceId}>
                <h3>
                  {o.date} · {o.label}
                </h3>
                {!o.candidates.length ? (
                  <p>No currently qualified/free replacement available.</p>
                ) : (
                  form(
                    'replacements',
                    'Confirm eligible replacement',
                    (d) => ({
                      absenceId: o.absenceId,
                      occurrenceId: o.occurrenceId,
                      teacherId: d.get('teacherId'),
                      reason: d.get('reason'),
                    }),
                    <>
                      <Field name="teacherId" label={`Replacement teacher ${o.occurrenceId}`}>
                        <select name="teacherId">
                          {o.candidates.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </Field>
                      {reason(`Replacement assignment reason ${o.occurrenceId}`)}
                    </>,
                  )
                )}
              </article>
            ))}
          {!rep.data.assignments.length && <p>No replacement assignments recorded.</p>}
          {rep.data.assignments.map((r) => (
            <article key={r.id} id={`replacement-${r.id}`} aria-label={`Replacement ${r.id}`}>
              <h3>
                {r.date} · <StatusBadge value={r.state} />
              </h3>
              <p>
                Teacher {r.teacherId} · lesson {r.occurrenceId}
              </p>
              <p>
                Assignment creates no earned bonus. Delivered teaching requires independent
                verification.
              </p>
              {r.evidence && <p>{r.evidence}</p>}
              {r.state === 'Assigned' &&
                r.ownerId === userId &&
                form(
                  `replacements/${r.id}/claim`,
                  'Claim delivered replacement',
                  (d) => ({
                    version: r.version,
                    evidence: d.get('evidence'),
                    reason: d.get('reason'),
                  }),
                  <>
                    <Field name="evidence" label={`Synthetic teaching evidence ${r.id}`} required />
                    {reason(`Replacement delivery reason ${r.id}`)}
                  </>,
                )}
              {r.state === 'Claimed' &&
                actions.includes('replacement.verify') &&
                r.assignerId !== userId &&
                r.ownerId !== userId &&
                form(
                  `replacements/${r.id}/verify`,
                  'Verify delivered replacement',
                  (d) => ({ version: r.version, reason: d.get('reason') }),
                  reason(`Replacement verification reason ${r.id}`),
                )}
              {['Assigned', 'Claimed'].includes(r.state) &&
                actions.includes('replacement.manage') &&
                form(
                  `replacements/${r.id}/cancel`,
                  'Cancel replacement commitment',
                  (d) => ({ version: r.version, reason: d.get('reason') }),
                  reason(`Replacement cancellation reason ${r.id}`),
                )}
            </article>
          ))}
        </>
      )}
      {expense.data && (
        <>
          <h2>Operational Khata and expenses</h2>
          <p>
            All local expenses require independent approval. Paid means a recorded synthetic cash
            event; this is not certified accounting.
          </p>
          <details>
            <summary>Prepare an expense commitment</summary>
            {form(
              'expenses',
              'Propose expense',
              (d) => ({
                amount: toMinor(String(d.get('amount'))),
                category: d.get('category'),
                vendor: d.get('vendor'),
                date: d.get('date'),
                syntheticOnly: true,
                reason: d.get('reason'),
              }),
              <>
                <Field name="amount" label="Expense PKR" required />
                <Field name="category" label="Synthetic expense category" required />
                <Field name="vendor" label="Synthetic vendor" required />
                <Field name="date" label="Expense local date" type="date" required />
                {reason('Expense proposal reason')}
              </>,
            )}
          </details>
          {!expense.data.rows.length && <p>No expenses recorded.</p>}
          {expense.data.rows.map((e) => (
            <article key={e._id} aria-label={`Expense ${e._id}`}>
              <h3>
                {e.category} · <StatusBadge value={e.state} />
              </h3>
              <p>
                {e.vendor} · {e.date} · {pkr(e.amount)}
                {e.reversalOf ? ` reverses ${e.reversalOf}` : ''}
              </p>
              {e.decisionReason && <p>{e.decisionReason}</p>}
              <ReceiptFiles
                id={e._id}
                editable={e.state === 'Pending' && e.authorId === userId}
                csrf={csrf}
              />
              {e.state === 'Pending' &&
                e.authorId !== userId &&
                actions.includes('expense.review') &&
                form(
                  `expenses/${e._id}/review`,
                  'Record expense review',
                  (d) => ({
                    version: e.version,
                    decision: d.get('decision'),
                    reason: d.get('reason'),
                  }),
                  <>
                    <Field name="decision" label={`Expense decision ${e._id}`}>
                      <select name="decision">
                        <option>Approved</option>
                        <option>Rejected</option>
                        <option>Returned</option>
                      </select>
                    </Field>
                    {reason(`Expense review reason ${e._id}`)}
                  </>,
                )}
              {e.state === 'Approved' &&
                !e.reversalOf &&
                form(
                  `expenses/${e._id}/pay`,
                  'Record approved expense paid',
                  (d) => ({
                    version: e.version,
                    date: d.get('date'),
                    reference: d.get('reference'),
                    reason: d.get('reason'),
                  }),
                  <>
                    <Field
                      name="date"
                      label={`Expense payment date ${e._id}`}
                      type="date"
                      required
                    />
                    <Field
                      name="reference"
                      label={`Expense payment DEMO reference ${e._id}`}
                      required
                    />
                    {reason(`Expense payment reason ${e._id}`)}
                  </>,
                )}
              {['Approved', 'Paid'].includes(e.state) && !e.reversalOf && (
                <details>
                  <summary>Propose linked expense reversal</summary>
                  {form(
                    `expenses/${e._id}/reverse`,
                    'Propose expense reversal',
                    (d) => ({
                      version: e.version,
                      date: d.get('date'),
                      reasonCode: d.get('reasonCode'),
                      ...(d.get('reference') ? { reference: d.get('reference') } : {}),
                      reason: d.get('reason'),
                    }),
                    <>
                      <Field name="reasonCode" label={`Expense reversal code ${e._id}`}>
                        <select name="reasonCode">
                          {['Duplicate', 'CancelledCommitment', 'ReturnedFunds', 'EntryError'].map(
                            (k) => (
                              <option key={k}>{k}</option>
                            ),
                          )}
                        </select>
                      </Field>
                      <Field
                        name="date"
                        label={`Expense reversal date ${e._id}`}
                        type="date"
                        required
                      />
                      <Field name="reference" label={`Returned funds DEMO reference ${e._id}`} />
                      {reason(`Expense reversal reason ${e._id}`)}
                    </>,
                  )}
                </details>
              )}
            </article>
          ))}
        </>
      )}
      {canSummary && (
        <>
          <h2>Reconciled financial summary</h2>
          <form
            {...safeForm}
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget),
                q = new URLSearchParams();
              for (const k of ['from', 'to']) if (d.get(k)) q.set(k, String(d.get(k)));
              setSummaryFilter(`?${q}`);
            }}
          >
            <Field name="from" label="Cash and accrual from" type="date" />
            <Field name="to" label="Cash and accrual through" type="date" />
            <Save busy={summary.loading}>Apply financial dates</Save>
          </form>
          {summary.data && (
            <>
              <p>{summary.data.basis}</p>
              <dl>
                {Object.entries(summary.data)
                  .filter(([k]) => k !== 'basis')
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{pkr(v)}</dd>
                    </div>
                  ))}
              </dl>
            </>
          )}
        </>
      )}
      <button type="button" onClick={reload} disabled={a.busy}>
        Refresh salary and finance
      </button>
    </Frame>
  );
}
