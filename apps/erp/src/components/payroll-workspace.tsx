'use client';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { staffSelfService, StaffPayslip } from './staff-presentation';
import type { payrollView } from '@/server/payroll/service';
import type { replacementView } from '@/server/payroll/replacements';
import type { expenseView, financialSummary } from '@/server/payroll/expenses';
import type { expenseFileRows } from '@/server/payroll/files';
import { toMinor } from '@/server/finance/money';
import { Field, Save, Feedback, safeForm, useDomainAction } from './domain-forms';
import { useDomainView } from './use-domain-view';
import { PrivateAttachments } from './private-attachments';
import { SearchField, useWorkspaceFilters } from './workspace-filters';
import {
  FinanceAreas,
  FinanceBadge,
  FinanceDisclosure,
  FinanceMoney,
  financeLabel,
} from './finance-presentation';
import { ContractAmounts, KhataBalances, SalaryProposal } from './payroll-presentation';
import { RegistryDrawer } from './registry-directory';

const areas = [
  { id: 'people', label: 'Employees', icon: '/registry' },
  { id: 'runs', label: 'Payroll runs', icon: '/payroll' },
  { id: 'payslips', label: 'Payslips', icon: '/reports' },
  { id: 'replacements', label: 'Replacement teaching', icon: '/timetable' },
  { id: 'expenses', label: 'Expenses', icon: '/fees' },
  { id: 'khata', label: 'Operational Khata', icon: '/reports' },
] as const;
type Area = (typeof areas)[number]['id'];
const listenHash = (callback: () => void) => {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
};
const getHash = () => window.location.hash;
const emptyHash = () => '';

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
      className="finance-form"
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
function ExpenseEvidence(props: { id: string; editable: boolean; csrf: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="finance-task" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Private receipt evidence</summary>
      {open && <ReceiptFiles {...props} />}
    </details>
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
  const [chosen, choose] = useState<Area | null>(null);
  const [selectedEmployee, selectEmployee] = useState('');
  const [expenseState, setExpenseState] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('');
  const employeeDialog = useRef<HTMLDialogElement>(null);
  const canPrepare = office && actions.includes('payroll.prepare');
  const expensePrepare = canExpense && actions.includes('expense.prepare');
  const hash = useSyncExternalStore(listenHash, getHash, emptyHash);
  const visibleAreas = areas.filter(
    ({ id }) =>
      ({
        people: office,
        runs: office,
        payslips: office || own,
        replacements: canReplacement,
        expenses: canExpense,
        khata: canSummary,
      })[id],
  );
  const area = visibleAreas.some((item) => item.id === chosen)
    ? chosen
    : canReplacement && hash.startsWith('#replacement-')
      ? 'replacements'
      : visibleAreas[0]?.id;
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
      canSummary && area === 'khata',
    ),
    a = useDomainAction('payroll', csrf);
  const payroll = !pay.loading && !pay.error ? pay.data : null;
  const replacement = !rep.loading && !rep.error ? rep.data : null;
  const expenses = !expense.loading && !expense.error ? expense.data : null;
  const employee = payroll?.office
    ? payroll.people.find((person) => person.id === selectedEmployee)
    : undefined;
  const expenseRows =
    expenses?.rows.filter(
      (item) =>
        (!expenseState || item.state === expenseState) &&
        (!expenseCategory || item.category === expenseCategory),
    ) ?? [];
  useEffect(() => {
    if (area === 'replacements' && replacement && hash.startsWith('#replacement-'))
      document.getElementById(hash.slice(1))?.focus();
  }, [area, hash, replacement]);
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
  if (!visibleAreas.length)
    return <p role="status">Salary and finance permissions are required.</p>;

  const duplicateEmployee = (name: string) =>
    (payroll?.people.filter((person) => person.name === name).length ?? 0) > 1;
  const scopedOffice = office && payroll?.office;
  const lines =
    payroll && (scopedOffice || !payroll.office)
      ? payroll.lines.filter((line) => scopedOffice || line.ownerId === userId)
      : [];
  return (
    <div className={`finance-premium${staffView ? ' staff-experience staff-salary' : ''}`}>
      {visibleAreas.length > 1 && area && (
        <FinanceAreas
          areas={visibleAreas}
          active={area}
          label="Payroll and expense work areas"
          onSelect={(id) => {
            choose(id);
            a.setError('');
          }}
        />
      )}
      <Feedback
        error={
          a.error ||
          pay.error ||
          rep.error ||
          expense.error ||
          (area === 'khata' ? summary.error : '')
        }
        message={a.message}
      />
      {(pay.loading || rep.loading || expense.loading || (area === 'khata' && summary.loading)) && (
        <p role="status">Loading authorized HR and finance sources…</p>
      )}
      <section className="finance-panel">
        <div className="finance-heading">
          <div>
            <p className="finance-kicker">
              {staffView || !office ? 'Employee self-service' : 'Payroll and expenses'}
            </p>
            <h2>
              {area === 'payslips'
                ? 'Approved salary status and payslips'
                : area === 'replacements'
                  ? 'Verified absences and replacement teaching'
                  : area === 'khata'
                    ? 'Reconciled financial summary'
                    : visibleAreas.find((item) => item.id === area)?.label}
            </h2>
          </div>
          <button className="secondary" type="button" onClick={reload} disabled={a.busy}>
            Refresh salary and finance
          </button>
        </div>
        {area === 'people' && office && !pay.error && pay.data?.office && (
          <>
            <form
              {...safeForm}
              className="finance-filters"
              aria-label="Search payroll employees"
              onSubmit={(e) => {
                e.preventDefault();
                updateEmployee({
                  employeeSearch: String(new FormData(e.currentTarget).get('employeeSearch') ?? ''),
                  employeePage: 1,
                });
              }}
            >
              <SearchField
                name="employeeSearch"
                label="Employee search (name, DEMO code or UUID)"
                value={employeeSearch}
                onValue={(value) => updateEmployee({ employeeSearch: value, employeePage: 1 })}
              />
              <Save busy={pay.loading}>Find payroll employees</Save>
            </form>
            {scopedOffice && (
              <>
                <p>
                  {payroll.peopleTotal} matching employees · page {payroll.employeePage}
                </p>
                {(payroll.employeePage > 1 || payroll.peopleHasNext) && (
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
                      disabled={pay.loading || !payroll.peopleHasNext}
                      onClick={() => updateEmployee({ employeePage: employeePage + 1 })}
                    >
                      Next employee page
                    </button>
                  </div>
                )}

                <div className="finance-list">
                  {!payroll.people.length && (
                    <p className="finance-empty">No employees match the search.</p>
                  )}
                  {payroll.people.map((person) => (
                    <article className="finance-record finance-heading" key={person.id}>
                      <div>
                        <h3>{person.name}</h3>
                        <p>{person.kind}</p>
                        {duplicateEmployee(person.name) && (
                          <p
                            className="finance-record-reference"
                            id={`payroll-reference-${person.id}`}
                          >
                            Employee record ID · {person.id}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        className="secondary"
                        aria-label={`View payroll for ${person.name}`}
                        aria-describedby={
                          duplicateEmployee(person.name)
                            ? `payroll-reference-${person.id}`
                            : undefined
                        }
                        onClick={() => selectEmployee(person.id)}
                      >
                        View payroll record
                      </button>
                    </article>
                  ))}
                </div>
                {canPrepare && (
                  <div className="finance-tools">
                    <details className="finance-task">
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
                            d.get('allowances') === '0'
                              ? '0'
                              : toMinor(String(d.get('allowances')), true),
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
                              {payroll.people.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} · {p.kind}
                                  {duplicateEmployee(p.name) ? ` · ${p.id}` : ''}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <Field
                            name="start"
                            label="Contract effective start"
                            type="date"
                            required
                          />
                          <Field
                            name="end"
                            label="Contract effective end (exclusive)"
                            type="date"
                            required
                          />
                          <Field name="base" label="Monthly base PKR" required />
                          <Field
                            name="allowances"
                            label="Monthly allowances PKR"
                            defaultValue="0"
                            required
                          />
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
                          <Field
                            name="absentDayDeduction"
                            label="Explicit absent-day deduction PKR"
                          />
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
                    <details className="finance-task">
                      <summary>Propose salary increment, bonus or exceptional correction</summary>
                      {form(
                        'adjustments',
                        'Propose salary adjustment',
                        (d) => ({
                          personId: d.get('personId'),
                          periodStart: d.get('periodStart'),
                          kind: d.get('kind'),
                          amount: toMinor(String(d.get('amount'))),
                          ...(d.get('originalLineId')
                            ? { originalLineId: d.get('originalLineId') }
                            : {}),
                          reason: d.get('reason'),
                        }),
                        <>
                          <Field name="personId" label="Salary adjustment employee">
                            <select name="personId">
                              {payroll.people.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                  {duplicateEmployee(p.name) ? ` · ${p.id}` : ''}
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
                  </div>
                )}
                <div className="finance-list">
                  <h3>Salary proposals</h3>
                  {!payroll.proposals.length && (
                    <p className="finance-empty">No salary proposals recorded.</p>
                  )}
                  {payroll.proposals.map((q) => (
                    <article
                      className="finance-record"
                      key={q._id}
                      aria-label={`Salary proposal ${q._id}`}
                    >
                      <div className="finance-heading">
                        <h4>
                          {q.kind === 'SalaryContractVersion'
                            ? 'Salary contract'
                            : 'Salary adjustment'}
                        </h4>
                        <FinanceBadge value={q.state} />
                      </div>
                      <SalaryProposal
                        proposal={q}
                        employee={
                          payroll.people.find((person) => person.id === q.payload.personId)?.name
                        }
                      />
                      {q.state === 'Pending' && q.proposerId === userId && (
                        <p>A different authorized Principal must review.</p>
                      )}
                      {q.state === 'Pending' &&
                        q.proposerId !== userId &&
                        actions.includes('payroll.review') && (
                          <FinanceDisclosure title="Review salary proposal">
                            {form(
                              `proposals/${q._id}/review`,
                              'Record salary proposal review',
                              (d) => ({
                                version: q.version,
                                decision: d.get('decision'),
                                reason: d.get('reason'),
                              }),
                              <>
                                <Field name="decision" label={'Salary proposal decision'}>
                                  <select name="decision">
                                    <option>Approved</option>
                                    <option>Rejected</option>
                                    <option>Returned</option>
                                  </select>
                                </Field>
                                {reason('Salary proposal review reason')}
                              </>,
                            )}
                          </FinanceDisclosure>
                        )}
                    </article>
                  ))}
                </div>
              </>
            )}
          </>
        )}
        {area === 'runs' && scopedOffice && (
          <div className="finance-list">
            {canPrepare && (
              <details className="finance-task">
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
                      {payroll.people.map((p) => (
                        <label className="check" key={p.id}>
                          <input type="checkbox" name="personIds" value={p.id} />
                          {p.name} · {p.kind}
                          {duplicateEmployee(p.name) ? ` · ${p.id}` : ''}
                        </label>
                      ))}
                    </fieldset>
                    {reason('Payroll preparation reason')}
                  </>,
                )}
              </details>
            )}
            {!payroll.runs.length && <p className="finance-empty">No payroll runs prepared.</p>}
            {payroll.runs.map((r) => (
              <article className="finance-record" key={r._id} aria-label={`Payroll run ${r._id}`}>
                <div className="finance-heading">
                  <h3>
                    {r.start} through {r.end} (end exclusive)
                  </h3>
                  <FinanceBadge value={r.state} />
                </div>
                <p>
                  {r.lines.length} employee {r.lines.length === 1 ? 'record' : 'records'}
                </p>
                <FinanceDisclosure title="View payroll sources">
                  <p>
                    Run ID {r._id} · Revision {r.version}
                  </p>
                  {r.lines.map((l) => (
                    <div className="finance-record" key={l.personId}>
                      <div className="finance-heading">
                        <h4>{l.name}</h4>
                        <FinanceBadge value={l.status} />
                      </div>
                      <FinanceMoney
                        entries={[
                          ['Base', l.base],
                          ['Allowances', l.allowances],
                          ['Deductions', l.deductions],
                          ['Verified extra teaching', l.extraBonus],
                          ['Approved adjustments', l.adjustments],
                          ['Total', l.total],
                        ]}
                      />
                      <p>
                        Verified attendance sources{' '}
                        {l.attendance
                          .map((x) => `${x.date} · ${x.status} · Revision ${x.version}`)
                          .join(', ') || 'None'}
                      </p>
                      {l.blockers.map((b) => (
                        <p key={b}>{b}</p>
                      ))}
                      <FinanceDisclosure title="Line references">
                        <dl className="finance-audit">
                          <div>
                            <dt>Employee ID</dt>
                            <dd>{l.personId}</dd>
                          </div>
                          {l.contractId && (
                            <div>
                              <dt>Contract ID</dt>
                              <dd>
                                {l.contractId} · Revision {l.contractVersion}
                              </dd>
                            </div>
                          )}
                          <div>
                            <dt>Attendance IDs</dt>
                            <dd>{l.attendance.map((entry) => entry.id).join(', ') || 'None'}</dd>
                          </div>
                          <div>
                            <dt>Work dates</dt>
                            <dd>{l.workDates.join(', ') || 'None'}</dd>
                          </div>
                          <div>
                            <dt>Extra teaching IDs</dt>
                            <dd>{l.extraIds.join(', ') || 'None'}</dd>
                          </div>
                          <div>
                            <dt>Adjustment IDs</dt>
                            <dd>{l.adjustmentIds.join(', ') || 'None'}</dd>
                          </div>
                          <div>
                            <dt>Source hash</dt>
                            <dd>{l.sourceHash}</dd>
                          </div>
                        </dl>
                      </FinanceDisclosure>
                    </div>
                  ))}
                  {r.decisionReason && <p>Decision reason · {r.decisionReason}</p>}
                </FinanceDisclosure>
                {canPrepare && r.state === 'Draft' && r.proposerId === userId && (
                  <FinanceDisclosure title="Manage payroll draft">
                    {form(
                      `runs/${r._id}/draft-actions`,
                      'Apply payroll draft action',
                      (d) => ({ version: r.version, reason: d.get('reason'), kind: d.get('kind') }),
                      <>
                        <Field name="kind" label={'Payroll draft action'}>
                          <select name="kind">
                            <option value="refresh">Refresh verified sources</option>
                            <option value="submit">Submit for independent review</option>
                            <option value="void">Void unused draft</option>
                          </select>
                        </Field>
                        {reason('Payroll draft reason')}
                      </>,
                    )}
                  </FinanceDisclosure>
                )}
                {r.state === 'Submitted' &&
                  actions.includes('payroll.review') &&
                  r.proposerId !== userId && (
                    <FinanceDisclosure title="Review submitted payroll">
                      {form(
                        `runs/${r._id}/review`,
                        'Record payroll review',
                        (d) => ({
                          version: r.version,
                          decision: d.get('decision'),
                          reason: d.get('reason'),
                        }),
                        <>
                          <Field name="decision" label={'Payroll review decision'}>
                            <select name="decision">
                              <option>Approved</option>
                              <option>Returned</option>
                              <option>Rejected</option>
                            </select>
                          </Field>
                          {reason('Payroll review reason')}
                        </>,
                      )}
                    </FinanceDisclosure>
                  )}
                {canPrepare && r.state === 'Approved' && (
                  <FinanceDisclosure title="Record payroll payment">
                    {form(
                      `runs/${r._id}/pay`,
                      'Record approved payroll paid',
                      (d) => ({
                        version: r.version,
                        date: d.get('date'),
                        reference: d.get('reference'),
                        reason: d.get('reason'),
                      }),
                      <>
                        <Field name="date" label={'Payroll payment date'} type="date" required />
                        <Field name="reference" label={'Payroll payment DEMO reference'} required />
                        {reason('Payroll payment reason')}
                      </>,
                    )}
                  </FinanceDisclosure>
                )}
              </article>
            ))}
          </div>
        )}
        {area === 'payslips' && payroll && (
          <>
            <p>
              Approval and payment are separate. Use the payment status on each approved payslip.
            </p>
            {!lines.length && <p className="finance-empty">No approved payslip available.</p>}
            <div className={staffView ? 'staff-payslip-list' : 'finance-list'}>
              {lines.map((l) => (
                <article key={l._id} className="finance-record" aria-label={`Payslip ${l._id}`}>
                  {!office || staffView ? (
                    <StaffPayslip line={l} userId={userId} />
                  ) : (
                    <>
                      <div className="finance-heading">
                        <h3>{l.name}</h3>
                        <FinanceBadge value={l.paymentStatus} />
                      </div>
                      <p>
                        Payroll period {l.start} through {l.end} (end exclusive)
                      </p>
                      <FinanceMoney entries={[['Approved total', l.total]]} />
                      <a className="finance-text-action" href={`/api/payroll/payslips/${l._id}`}>
                        Download approved payslip
                      </a>
                      <FinanceDisclosure title="Payslip references">
                        <p>
                          Payslip ID {l._id} · Run ID {l.runId}
                        </p>
                      </FinanceDisclosure>
                    </>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
        {area === 'replacements' && replacement && (
          <div className="finance-list">
            {replacement.office &&
              actions.includes('replacement.manage') &&
              replacement.affected.map((o) => (
                <article className="finance-record" key={o.occurrenceId}>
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
            {!replacement.assignments.length && (
              <p className="finance-empty">No replacement assignments recorded.</p>
            )}
            {replacement.assignments.map((r) => (
              <article
                className="finance-record"
                tabIndex={-1}
                key={r.id}
                id={`replacement-${r.id}`}
                aria-label={`Replacement ${r.id}`}
              >
                <h3>
                  {r.date} · <FinanceBadge value={r.state} />
                </h3>
                <p>
                  Delivered teaching requires independent verification before it can count toward
                  pay.
                </p>
                <FinanceDisclosure title="Assignment references and evidence">
                  <p>
                    Teacher ID {r.teacherId} · Lesson ID {r.occurrenceId}
                  </p>
                  {r.evidence && <p>{r.evidence}</p>}
                </FinanceDisclosure>
                {actions.includes('replacement.claim') &&
                  r.state === 'Assigned' &&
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
                      <Field
                        name="evidence"
                        label={`Synthetic teaching evidence ${r.id}`}
                        required
                      />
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
          </div>
        )}
        {area === 'expenses' && expenses && (
          <div className="finance-list">
            <p>Independent review is required. Paid identifies a recorded cash event.</p>
            {expensePrepare && (
              <details className="finance-task">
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
            )}
            <div className="finance-fields">
              <Field name="expenseCategory" label="Expense category filter">
                <select
                  value={expenseCategory}
                  onChange={(event) => setExpenseCategory(event.target.value)}
                >
                  <option value="">All categories</option>
                  {[...new Set(expenses.rows.map((item) => item.category))].sort().map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </Field>
              <Field name="expenseState" label="Expense status filter">
                <select
                  value={expenseState}
                  onChange={(event) => setExpenseState(event.target.value)}
                >
                  <option value="">All statuses</option>
                  {[...new Set(expenses.rows.map((item) => item.state))].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </Field>
            </div>
            {!expenseRows.length && <p className="finance-empty">No expenses match this view.</p>}
            {expenseRows.map((e) => (
              <article key={e._id} aria-label={`Expense ${e._id}`} className="finance-record">
                <div className="finance-heading">
                  <h3>{e.category}</h3>
                  <FinanceBadge value={e.state} />
                </div>
                <p>
                  {e.vendor} · {e.date}
                  {e.reversalOf ? ' · Linked reversal' : ''}
                </p>
                <FinanceMoney entries={[['Recorded amount', e.amount]]} />
                <ExpenseEvidence
                  id={e._id}
                  editable={expensePrepare && e.state === 'Pending' && e.authorId === userId}
                  csrf={csrf}
                />
                <FinanceDisclosure title="Expense references">
                  <dl className="finance-audit">
                    <div>
                      <dt>Expense ID</dt>
                      <dd>{e._id}</dd>
                    </div>
                    <div>
                      <dt>Version</dt>
                      <dd>{e.version}</dd>
                    </div>
                    <div>
                      <dt>Author ID</dt>
                      <dd>{e.authorId}</dd>
                    </div>
                    {e.approverId && (
                      <div>
                        <dt>Reviewer ID</dt>
                        <dd>{e.approverId}</dd>
                      </div>
                    )}
                    {e.reversalOf && (
                      <div>
                        <dt>Original expense</dt>
                        <dd>
                          {e.reversalOf} · Version {e.originalVersion}
                        </dd>
                      </div>
                    )}
                    {e.reasonCode && (
                      <div>
                        <dt>Reversal reason</dt>
                        <dd>{financeLabel(e.reasonCode)}</dd>
                      </div>
                    )}
                    {e.refundReference && (
                      <div>
                        <dt>Return reference</dt>
                        <dd>{e.refundReference}</dd>
                      </div>
                    )}
                    {e.decisionReason && (
                      <div>
                        <dt>Decision reason</dt>
                        <dd>{e.decisionReason}</dd>
                      </div>
                    )}
                  </dl>
                </FinanceDisclosure>
                {e.state === 'Pending' &&
                  e.authorId !== userId &&
                  actions.includes('expense.review') && (
                    <FinanceDisclosure title="Review expense">
                      {form(
                        `expenses/${e._id}/review`,
                        'Record expense review',
                        (d) => ({
                          version: e.version,
                          decision: d.get('decision'),
                          reason: d.get('reason'),
                        }),
                        <>
                          <Field name="decision" label={'Expense decision'}>
                            <select name="decision">
                              <option>Approved</option>
                              <option>Rejected</option>
                              <option>Returned</option>
                            </select>
                          </Field>
                          {reason('Expense review reason')}
                        </>,
                      )}
                    </FinanceDisclosure>
                  )}
                {expensePrepare && e.state === 'Approved' && !e.reversalOf && (
                  <FinanceDisclosure title="Record expense payment">
                    {form(
                      `expenses/${e._id}/pay`,
                      'Record approved expense paid',
                      (d) => ({
                        version: e.version,
                        date: d.get('date'),
                        reference: d.get('reference'),
                        reason: d.get('reason'),
                      }),
                      <>
                        <Field name="date" label={'Expense payment date'} type="date" required />
                        <Field name="reference" label={'Expense payment DEMO reference'} required />
                        {reason('Expense payment reason')}
                      </>,
                    )}
                  </FinanceDisclosure>
                )}
                {expensePrepare && ['Approved', 'Paid'].includes(e.state) && !e.reversalOf && (
                  <details className="finance-task">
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
                        <Field name="reasonCode" label={'Expense reversal code'}>
                          <select name="reasonCode">
                            {[
                              'Duplicate',
                              'CancelledCommitment',
                              'ReturnedFunds',
                              'EntryError',
                            ].map((k) => (
                              <option key={k}>{k}</option>
                            ))}
                          </select>
                        </Field>
                        <Field name="date" label={'Expense reversal date'} type="date" required />
                        <Field name="reference" label={'Returned funds DEMO reference'} />
                        {reason('Expense reversal reason')}
                      </>,
                    )}
                  </details>
                )}
              </article>
            ))}
          </div>
        )}
        {area === 'khata' && canSummary && (
          <>
            <form
              {...safeForm}
              className="finance-filters"
              aria-label="Filter Khata dates"
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget),
                  q = new URLSearchParams();
                for (const k of ['from', 'to']) if (d.get(k)) q.set(k, String(d.get(k)));
                setSummaryFilter(`?${q}`);
              }}
            >
              <Field
                name="from"
                label="Cash and accrual from"
                type="date"
                defaultValue={new URLSearchParams(summaryFilter).get('from') ?? ''}
              />
              <Field
                name="to"
                label="Cash and accrual through"
                type="date"
                defaultValue={new URLSearchParams(summaryFilter).get('to') ?? ''}
              />
              <Save busy={summary.loading}>Apply financial dates</Save>
            </form>

            {summary.data && !summary.loading && !summary.error && (
              <KhataBalances summary={summary.data} />
            )}
          </>
        )}
      </section>
      {selectedEmployee && (
        <RegistryDrawer
          dialog={employeeDialog}
          title="Employee payroll record"
          onClose={() => selectEmployee('')}
        >
          {pay.loading && <p role="status">Refreshing employee payroll…</p>}
          {employee && payroll ? (
            <>
              <h3>{employee.name}</h3>
              <p>{employee.kind}</p>
              <FinanceDisclosure title="Employee record reference">
                <p>{employee.id}</p>
              </FinanceDisclosure>
              <h4>Approved salary contracts</h4>
              {!payroll.contracts.some((contract) => contract.personId === employee.id) && (
                <p className="finance-empty">No approved salary contracts for this employee.</p>
              )}
              {payroll.contracts
                .filter((contract) => contract.personId === employee.id)
                .map((contract) => (
                  <article className="finance-record" key={contract._id}>
                    <div className="finance-heading">
                      <h4>Contract version {contract.version}</h4>
                      <FinanceBadge value="Approved" />
                    </div>
                    <p>
                      {contract.start} through {contract.end} (end exclusive)
                    </p>
                    <ContractAmounts terms={contract} />
                    <FinanceDisclosure title="Contract references">
                      <p>
                        Contract ID {contract._id} · Approval ID {contract.approvalId}
                      </p>
                      <p>Declared work dates · {contract.workDates.join(', ')}</p>
                    </FinanceDisclosure>
                  </article>
                ))}
              <h4>Approved payslips</h4>
              {!payroll.lines.some((line) => line.personId === employee.id) && (
                <p className="finance-empty">No approved payslips for this employee.</p>
              )}
              {payroll.lines
                .filter((line) => line.personId === employee.id)
                .map((line) => (
                  <article className="finance-record" key={line._id}>
                    <div className="finance-heading">
                      <strong>
                        {line.start} through {line.end} (end exclusive)
                      </strong>
                      <FinanceBadge value={line.paymentStatus} />
                    </div>
                    <FinanceMoney entries={[['Approved total', line.total]]} />
                    <a className="finance-text-action" href={`/api/payroll/payslips/${line._id}`}>
                      Download approved payslip
                    </a>
                  </article>
                ))}
            </>
          ) : (
            !pay.loading && (
              <p className="finance-empty">This employee is unavailable in the current view.</p>
            )
          )}
        </RegistryDrawer>
      )}
    </div>
  );
}
