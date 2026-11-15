import type { attendanceView } from '@/server/attendance/service';
import type { payrollView } from '@/server/payroll/service';
import { pkr } from '@/server/finance/money';
// These predicates select presentation only. Unchanged server guards remain authoritative.
export function staffSelfService(actions: string[], area: 'attendance' | 'salary' | 'messages') {
  const required = {
    attendance: 'attendance.read',
    salary: 'payroll.read',
    messages: 'notice.read',
  };
  const elevated = {
    attendance: [
      'attendance.monitor',
      'attendance.take',
      'attendance.correct.request',
      'attendance.correct.review',
      'attendance.employee.record',
      'attendance.employee.verify',
      'attendance.policy',
      'leave.review',
    ],
    salary: ['payroll.office', 'replacement.read', 'expense.read', 'finance.summary'],
    messages: [
      'notice.manage',
      'notice.write',
      'notice.review',
      'ticket.triage',
      'ticket.handle',
      'ticket.configure',
      'communication.dispatch',
    ],
  };
  return actions.includes(required[area]) && !elevated[area].some((a) => actions.includes(a));
}
export function staffTaskLabel(href: string, original: string) {
  const labels: Record<string, string> = {
    '/registry': 'My profile',
    '/attendance': 'View attendance and leave',
    '/payroll': 'View salary and payslips',
    '/communications': 'View messages and notices',
  };
  return labels[href] ?? original;
}
export function staffStatus(value: string) {
  return (
    (
      { NotRecorded: 'Not recorded', PendingVerification: 'Pending verification' } as Record<
        string,
        string
      >
    )[value] ?? value
  );
}
export function staffInstant(value: string | Date) {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isFinite(d.getTime())
    ? new Intl.DateTimeFormat('en-PK', {
        timeZone: 'Asia/Karachi',
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(d)
    : String(value);
}
export function StaffProfile({
  record: r,
}: {
  record: { id: string; kind: string; code: string; name: string; active: boolean };
}) {
  return (
    <article className="staff-profile-record" aria-label={`${r.kind} profile ${r.code}`}>
      <h3>{r.name}</h3>
      <dl className="staff-facts">
        <div>
          <dt>Profile type</dt>
          <dd>{r.kind}</dd>
        </div>
        <div>
          <dt>Institutional identifier</dt>
          <dd>{r.code}</dd>
        </div>
        <div>
          <dt>Record ID</dt>
          <dd className="staff-reference">{r.id}</dd>
        </div>
        <div>
          <dt>Record status</dt>
          <dd>{r.active ? 'Active' : 'Archived'}</dd>
        </div>
      </dl>
      <p>
        Read-only profile. Contact the authorized office if these source details need correction.
      </p>
    </article>
  );
}
type Attendance = Awaited<ReturnType<typeof attendanceView>>;
export function StaffEmployeeHistory({ data, userId }: { data: Attendance; userId: string }) {
  const rows = data.employees.filter((r) => r.ownerId === userId),
    corrections = data.employeeCorrections.filter((c) => c.ownerId === userId);
  return (
    <>
      <div className="staff-attendance-list">
        {rows.length ? (
          rows.map((row) => (
            <article
              className="staff-attendance-record"
              key={row._id}
              aria-label={`Own attendance ${row.date}`}
            >
              <h3>
                <time dateTime={row.date}>{row.date}</time> ·{' '}
                {data.people.find((p) => p.id === row.personId)?.name ?? 'Authorized employee'}
              </h3>
              <dl className="staff-facts">
                <div>
                  <dt>Recorded status</dt>
                  <dd>{staffStatus(row.status)}</dd>
                </div>
                <div>
                  <dt>Record review</dt>
                  <dd>{staffStatus(row.state)}</dd>
                </div>
                <div>
                  <dt>Profile type</dt>
                  <dd>{row.kind}</dd>
                </div>
                <div>
                  <dt>Record version</dt>
                  <dd>{row.version}</dd>
                </div>
                <div>
                  <dt>Attendance record ID</dt>
                  <dd className="staff-reference">{row._id}</dd>
                </div>
                <div>
                  <dt>Profile ID</dt>
                  <dd className="staff-reference">{row.personId}</dd>
                </div>
              </dl>
            </article>
          ))
        ) : (
          <p>No employee attendance recorded in your scope.</p>
        )}
      </div>
      {corrections.map((c) => (
        <article key={c._id} className="staff-attendance-record">
          <h3>Employee correction</h3>
          <p>
            {staffStatus(c.status)} · {c.state} · {c.reason}
          </p>
          <p className="staff-reference">
            Correction {c._id} · expected record version {c.expectedVersion}
          </p>
        </article>
      ))}
    </>
  );
}
type Line = Awaited<ReturnType<typeof payrollView>>['lines'][number];
export function StaffPayslip({ line: l, userId }: { line: Line; userId: string }) {
  if (l.ownerId !== userId) return null;
  return (
    <>
      <h3>
        {l.name} · {l.start}
      </h3>
      <p>
        Salary period: <time dateTime={l.start}>{l.start}</time> to{' '}
        <time dateTime={l.end}>{l.end}</time> (end exclusive).
      </p>
      <p>
        Approved salary snapshot · Payment status: <strong>{l.paymentStatus}</strong>
      </p>
      <p className="staff-net-salary">
        Approved net salary <strong>{pkr(l.total)}</strong>
      </p>
      <a href={`/api/payroll/payslips/${l._id}`} aria-label={`Download approved payslip ${l._id}`}>
        Download approved payslip
      </a>
      <dl className="staff-salary-components">
        {[
          ['Base salary', l.base],
          ['Allowances', l.allowances],
          ['Deductions', l.deductions],
          ['Verified extra teaching', l.extraBonus],
          ['Approved adjustments', l.adjustments],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{pkr(value)}</dd>
          </div>
        ))}
      </dl>

      <details>
        <summary>Source references for this approved snapshot</summary>
        <dl className="staff-facts">
          <div>
            <dt>Payslip ID</dt>
            <dd className="staff-reference">{l._id}</dd>
          </div>
          <div>
            <dt>Run ID</dt>
            <dd className="staff-reference">{l.runId}</dd>
          </div>
          <div>
            <dt>Period ID</dt>
            <dd className="staff-reference">{l.periodId}</dd>
          </div>
          <div>
            <dt>Contract ID / version</dt>
            <dd className="staff-reference">
              {l.contractId ?? 'Not supplied'} · {l.contractVersion ?? 'Not supplied'}
            </dd>
          </div>
          <div>
            <dt>Source readiness</dt>
            <dd>{l.status}</dd>
          </div>
          <div>
            <dt>Approved at · Asia/Karachi</dt>
            <dd>{staffInstant(l.approvedAt)}</dd>
          </div>
        </dl>
        <p>Verified attendance sources:</p>
        {l.attendance.length ? (
          <ul>
            {l.attendance.map((a) => (
              <li key={a.id}>
                {a.date} · {a.status} · v{a.version} ·{' '}
                <span className="staff-reference">{a.id}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>No attendance source references in this snapshot.</p>
        )}
        <p className="staff-reference">
          Work dates: {l.workDates.join(', ') || 'None'}
          <br />
          Extra teaching references: {l.extraIds.join(', ') || 'None'}
          <br />
          Adjustment references: {l.adjustmentIds.join(', ') || 'None'}
          <br />
          Source hash: {l.sourceHash}
        </p>
        {l.blockers.map((b) => (
          <p role="status" key={b}>
            {b}
          </p>
        ))}
      </details>
    </>
  );
}
