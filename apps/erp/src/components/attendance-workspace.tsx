'use client';
import { useState, Fragment } from 'react';
import { staffSelfService, staffStatus, StaffEmployeeHistory } from './staff-presentation';
import type { attendanceView } from '@/server/attendance/service';
import { attendanceStatuses, statusCounts, type Status } from '@/server/attendance/schema';
import { Field, Feedback, Save, safeForm, useDomainAction } from './domain-forms';
import { useDomainView } from './use-domain-view';
type View = Awaited<ReturnType<typeof attendanceView>>;
type Preview = {
  id: string;
  version: number;
  sessionId: string;
  rows: { studentId: string; code: string; name: string; status: Status }[];
  counts: ReturnType<typeof statusCounts>;
  expiresAt: string;
};
const values = (f: HTMLFormElement) => Object.fromEntries(new FormData(f));
export function AttendanceWorkspace({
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
  const view = useDomainView<View>('attendance', 'view'),
    action = useDomainAction('attendance', csrf),
    [preview, setPreview] = useState<Preview | null>(null),
    [correctionSession, setCorrectionSession] = useState('');
  const d = view.data,
    busy = action.busy || view.loading,
    has = (a: string) => actions.includes(a);
  const staffView = staffPresentation && staffSelfService(actions, 'attendance');
  const Frame = staffView ? 'div' : Fragment;
  async function run(path: string, input: unknown, message?: string) {
    const result = await action.run(path, input, 'POST', message);
    if (result) view.reload();
    return result;
  }
  if (!d)
    return (
      <>
        <Feedback error={view.error} message="" />
        {view.loading ? (
          <p role="status">Loading authorized attendance…</p>
        ) : (
          <button onClick={view.reload}>Retry attendance</button>
        )}
      </>
    );
  const correction = d.sessions.find((s) => s._id === correctionSession),
    studentName = (id: string) =>
      d.sessions.flatMap((s) => s.roster).find((r) => r.studentId === id)?.name ??
      d.people.find((p) => p.id === id)?.name ??
      'Authorized profile',
    employeeName = (id: string) =>
      d.employeeChoices.find((p) => p.id === id)?.name ??
      d.people.find((p) => p.id === id)?.name ??
      'Authorized employee';
  function employeeAttendance() {
    if (!d) return null;
    return (
      <section>
        <h2
          id={staffView ? 'staff-attendance-history' : undefined}
          tabIndex={staffView ? -1 : undefined}
        >
          {staffView ? 'My attendance history' : 'Teacher and staff attendance'}
        </h2>
        <p>
          {staffView ? (
            'These are your recorded employee entries. Status and review are separate. Pending verification is not verified attendance; Not recorded is not Absent.'
          ) : (
            <>
              Teacher and Staff records have separate person/type scopes. An office entry is
              PendingVerification until another authorized reviewer approves. Employees cannot
              verify their own attendance.
            </>
          )}
        </p>
        {has('attendance.employee.record') && (
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              await run(
                'employees',
                values(e.currentTarget),
                'Employee attendance submitted for independent verification.',
              );
            }}
          >
            <Field name="personId" label="Employee profile">
              <select name="personId" required>
                <option value="">Choose employee</option>
                {d.employeeChoices.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.kind} · {p.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field name="date" label="Employee attendance date" type="date" required />
            <Field name="status" label="Employee attendance status">
              <select name="status">
                {attendanceStatuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field name="reason" label="Employee entry reason" required />
            <Save busy={busy}>Submit employee attendance</Save>
          </form>
        )}
        {staffView ? (
          <StaffEmployeeHistory data={d} userId={userId} />
        ) : (
          <>
            {d.employees.length ? (
              d.employees.map((r) => (
                <article className="record-block" key={r._id}>
                  <p>
                    {employeeName(r.personId)} · {r.kind} · {r.date} · {r.status} · {r.state} · v
                    {r.version}
                  </p>
                  {has('attendance.employee.verify') && r.state === 'PendingVerification' && (
                    <Review
                      label="Employee verification"
                      busy={busy}
                      onSubmit={(f) =>
                        run(`employees/${r._id}`, {
                          expectedVersion: r.version,
                          decision: f.decision,
                          reason: f.reason,
                        })
                      }
                    />
                  )}{' '}
                  {has('attendance.employee.record') && r.state === 'Verified' && (
                    <form
                      {...safeForm}
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const f = values(e.currentTarget);
                        await run(
                          `employees/${r._id}/correction`,
                          { expectedVersion: r.version, status: f.status, reason: f.reason },
                          'Employee correction requested, without changing the verified record.',
                        );
                      }}
                    >
                      <Field name="status" label="Requested employee correction status">
                        <select name="status">
                          {attendanceStatuses.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </Field>
                      <Field name="reason" label="Employee correction reason" required />
                      <Save busy={busy}>Request employee correction</Save>
                    </form>
                  )}
                </article>
              ))
            ) : (
              <p>No employee attendance recorded in your scope.</p>
            )}
            {d.employeeCorrections.map((c) => (
              <article key={c._id} className="record-block">
                <p>
                  Employee correction · {c.status} · {c.state} · {c.reason}
                </p>
                {has('attendance.employee.verify') && c.state === 'Pending' && (
                  <Review
                    label="Employee correction"
                    busy={busy}
                    onSubmit={(f) =>
                      run(`employee-corrections/${c._id}`, {
                        expectedVersion: c.version,
                        decision: f.decision,
                        reason: f.reason,
                      })
                    }
                  />
                )}
              </article>
            ))}
          </>
        )}
      </section>
    );
  }
  return (
    <Frame {...(staffView ? { className: 'staff-experience staff-attendance' } : {})}>
      <Feedback error={action.error || view.error} message={action.message} />
      <button onClick={view.reload} disabled={busy}>
        Refresh attendance
      </button>
      <p>
        Synthetic policy v{d.policy?.version ?? 'pending'} · {d.policy?.mode ?? 'PolicyPending'}{' '}
        mode · initial backdate {d.policy?.initialBackdateDays ?? 'unknown'} days. Confirmed
        sessions lock; changes require independent review. No salary consequence is calculated.
      </p>
      {has('attendance.take') && (
        <section>
          <h2>Review lesson attendance</h2>
          <p>
            All eligible students are Present except exact absent institutional identifiers;
            approved leave stays Leave. Names cannot identify absences. Pending leave is not
            approved leave.
          </p>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = values(e.currentTarget);
              const result = await action.run<Preview>(
                'preview',
                {
                  occurrenceId: f.occurrenceId,
                  absentCodes: String(f.absentCodes ?? '')
                    .split(/[\s,;]+/)
                    .filter(Boolean),
                  reason: f.reason,
                },
                'POST',
                'Preview ready. Review every status before confirming.',
              );
              if (result) setPreview(result);
            }}
          >
            <Field name="occurrenceId" label="Assigned lesson">
              <select name="occurrenceId" required>
                <option value="">Choose a dated lesson</option>
                {d.lessons.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.date} · {o.section} · {o.subject}
                  </option>
                ))}
              </select>
            </Field>
            <Field name="absentCodes" label="Absent roll identifiers (DEMO- codes)">
              <textarea name="absentCodes" rows={3} maxLength={8000} />
            </Field>
            <Field name="reason" label="Attendance entry reason" required maxLength={300} />
            <Save busy={busy}>Preview all present except absences</Save>
          </form>
          {preview && (
            <article className="record-block">
              <h3>Confirm reviewed roster</h3>
              <p>
                {preview.counts.total} eligible · {preview.counts.present} Present ·{' '}
                {preview.counts.absent} Absent · {preview.counts.leave} Leave · expires{' '}
                {new Date(preview.expiresAt).toLocaleTimeString('en-PK', {
                  timeZone: 'Asia/Karachi',
                })}
              </p>
              <div
                className="table-wrap"
                role="region"
                aria-label="Attendance preview; scroll horizontally"
                tabIndex={0}
              >
                <table className="attendance-table">
                  <caption>Attendance preview</caption>
                  <thead>
                    <tr>
                      <th>Roll identifier</th>
                      <th>Name</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((r) => (
                      <tr key={r.studentId}>
                        <td>{r.code}</td>
                        <td>{r.name}</td>
                        <td>{r.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <form
                {...safeForm}
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (
                    await run(
                      'confirm',
                      {
                        previewId: preview.id,
                        expectedVersion: preview.version,
                        confirm: true,
                        reason: values(e.currentTarget).reason,
                      },
                      'Attendance confirmed and locked. Guardian delivery remains blocked.',
                    )
                  )
                    setPreview(null);
                }}
              >
                <label className="check">
                  <input type="checkbox" required />I reviewed the complete dated roster and confirm
                  these statuses
                </label>
                <Field name="reason" label="Confirmation reason" required />
                <Save busy={busy}>Confirm and lock attendance</Save>
              </form>
              <button disabled={busy} onClick={() => setPreview(null)}>
                Discard preview
              </button>
            </article>
          )}
        </section>
      )}
      {staffView && (
        <>
          <nav className="staff-section-links" aria-label="My attendance and leave sections">
            <a href="#staff-attendance-history">Attendance history</a>
            <a href="#staff-leave-requests">Leave requests</a>
          </nav>
          {employeeAttendance()}
        </>
      )}
      {(!staffView || d.studentRows.length > 0) && (
        <section>
          <h2>Recorded student attendance</h2>
          {d.studentRows.length ? (
            <div
              className="table-wrap"
              role="region"
              aria-label="Attendance records; scroll horizontally"
              tabIndex={0}
            >
              <table className="attendance-table">
                <caption>Authorized attendance records</caption>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Profile</th>
                    <th>Status</th>
                    <th>Revision</th>
                  </tr>
                </thead>
                <tbody>
                  {d.studentRows.map((r) => (
                    <tr key={r._id}>
                      <td>
                        {d.sessions.find((s) => s._id === r.sessionId)?.date ??
                          'Historical session'}
                      </td>
                      <td>{studentName(r.studentId)}</td>
                      <td>{r.status}</td>
                      <td>{r.version}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No attendance recorded in your scope. NotRecorded is not Absent.</p>
          )}
          {(has('attendance.monitor') || has('attendance.take')) &&
            d.sessions.map((s) => {
              const counts = statusCounts(d.studentRows.filter((r) => r.sessionId === s._id));
              return (
                <p key={s._id}>
                  {s.date} · {s.state} · v{s.version} · {counts.total} recorded · {counts.present}{' '}
                  Present · {counts.absent} Absent · {counts.leave} Leave
                </p>
              );
            })}
        </section>
      )}
      {has('attendance.correct.request') && (
        <section>
          <h2>Request attendance correction</h2>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!correction) return;
              const f = values(e.currentTarget);
              await run(
                'corrections',
                {
                  sessionId: correction._id,
                  expectedVersion: correction.version,
                  changes: [{ studentId: f.studentId, status: f.status }],
                  reason: f.reason,
                },
                'Correction requested. Records are unchanged until independent approval.',
              );
            }}
          >
            <Field name="sessionId" label="Locked session to correct">
              <select
                value={correctionSession}
                onChange={(e) => setCorrectionSession(e.target.value)}
                required
              >
                <option value="">Choose your locked session</option>
                {d.sessions
                  .filter((s) => s.state === 'Locked')
                  .map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.date} · {s._id.slice(0, 8)} · v{s.version}
                    </option>
                  ))}
              </select>
            </Field>
            <Field name="studentId" label="Correction student">
              <select name="studentId" required>
                <option value="">Choose student</option>
                {correction?.roster.map((r) => (
                  <option key={r.studentId} value={r.studentId}>
                    {r.code} · {r.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field name="status" label="Corrected attendance status">
              <select name="status">
                {attendanceStatuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field name="reason" label="Correction reason" required />
            <Save busy={busy}>Request reviewed correction</Save>
          </form>
        </section>
      )}
      {d.corrections.length > 0 && (
        <section>
          <h2>Student correction requests</h2>
          {d.corrections.map((c) => (
            <article key={c._id} className="record-block">
              <p>
                {c.state} · {c.reason} ·{' '}
                {c.changes.map((x) => `${studentName(x.studentId)}: ${x.status}`).join(', ')}
              </p>
              {has('attendance.correct.review') && c.state === 'Pending' && (
                <Review
                  label="Student correction"
                  busy={busy}
                  onSubmit={(f) =>
                    run(`corrections/${c._id}`, {
                      expectedVersion: c.version,
                      decision: f.decision,
                      reason: f.reason,
                    })
                  }
                />
              )}
            </article>
          ))}
        </section>
      )}
      <section>
        <h2
          id={staffView ? 'staff-leave-requests' : undefined}
          tabIndex={staffView ? -1 : undefined}
        >
          Leave requests and evidence
        </h2>
        {staffView && (
          <p>
            Review your requests below. Pending is not approved leave. The end date is exclusive: it
            is not counted as a leave day.
          </p>
        )}
        <p>
          Evidence is encrypted synthetic text. Do not enter medical, minor or institutional
          details. File evidence stays unavailable until the protected file workflow is verified.
        </p>
        {d.people.length > 0 && (!staffView || has('leave.request')) ? (
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              await run(
                'leaves',
                values(e.currentTarget),
                'Leave requested as Pending. Attendance is unchanged.',
              );
            }}
          >
            <Field name="personId" label="My leave profile">
              <select name="personId" required>
                {d.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.kind} · {p.name}
                    {staffView && d.people.length > 1 ? ` · ${p.id}` : ''}
                  </option>
                ))}
              </select>
            </Field>
            <Field name="start" label="Leave start (inclusive)" type="date" required />
            <Field name="end" label="Leave end (exclusive)" type="date" required />
            <Field name="reason" label="Leave reason" required maxLength={300} />
            <Field name="evidence" label="Synthetic leave evidence">
              <textarea name="evidence" maxLength={2000} rows={3} />
            </Field>
            <Save busy={busy}>Request leave</Save>
          </form>
        ) : (
          <p>
            {staffView && !has('leave.request')
              ? 'Leave requests are unavailable with your current permissions.'
              : 'No linked Student/Teacher/Staff profile for a personal leave request.'}
          </p>
        )}
        {d.leaves.length ? (
          d.leaves.map((l) => (
            <article className="record-block" key={l._id}>
              <p>
                {l.personKind} · {l.start} to {l.end} · {staffView ? staffStatus(l.state) : l.state}
                {staffView ? ' · end date exclusive' : ''}
              </p>
              <p>{l.reason}</p>
              {l.evidence && (
                <details>
                  <summary>Restricted synthetic evidence</summary>
                  <p>{l.evidence}</p>
                </details>
              )}
              {has('leave.review') && l.ownerId !== userId && l.state === 'Pending' && (
                <Review
                  label="Leave"
                  busy={busy}
                  onSubmit={(f) =>
                    run(`leaves/${l._id}`, {
                      expectedVersion: l.version,
                      decision: f.decision,
                      reason: f.reason,
                    })
                  }
                />
              )}
              {l.ownerId === userId && (!staffView || has('leave.request')) && (
                <form
                  {...safeForm}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await run(`leaves/${l._id}`, {
                      expectedVersion: l.version,
                      decision: 'Cancelled',
                      reason: values(e.currentTarget).reason,
                    });
                  }}
                >
                  <Field name="reason" label="Own leave cancellation reason" required />
                  <Save busy={busy || !['Pending', 'Approved'].includes(l.state)}>
                    Cancel my leave
                  </Save>
                </form>
              )}
            </article>
          ))
        ) : (
          <p>No authorized leave requests.</p>
        )}
      </section>
      {!staffView && employeeAttendance()}
      {has('attendance.monitor') && (
        <section>
          <h2>Pending alert and analysis events</h2>
          <p>
            Guardian delivery is BlockedConfiguration. Internal teacher absence/replacement events
            are queued, not sent messages or assigned lectures.
          </p>
          {d.events.length ? (
            <ul>
              {d.events.map((e) => (
                <li key={e.id}>
                  {e.kind} · {e.state}
                </li>
              ))}
            </ul>
          ) : (
            <p>No absence events recorded.</p>
          )}
        </section>
      )}
      {has('attendance.policy') && (
        <details>
          <summary>Synthetic local attendance policy</summary>
          <p>
            Not institutionally approved. Daily mode intentionally blocks until its authority and
            aggregation rules are confirmed.
          </p>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = values(e.currentTarget);
              await run('policy', {
                mode: f.mode,
                initialBackdateDays: Number(f.initialBackdateDays),
                correctionDays: Number(f.correctionDays),
                futureLeaveDays: Number(f.futureLeaveDays),
                reason: f.reason,
              });
            }}
          >
            <Field name="mode" label="Synthetic attendance mode">
              <select name="mode" defaultValue={d.policy?.mode ?? 'Period'}>
                <option>Period</option>
                <option>Day</option>
              </select>
            </Field>
            <Field
              name="initialBackdateDays"
              label="Synthetic initial backdate days"
              type="number"
              defaultValue={String(d.policy?.initialBackdateDays ?? 7)}
              required
            />
            <Field
              name="correctionDays"
              label="Synthetic correction window days"
              type="number"
              defaultValue={String(d.policy?.correctionDays ?? 30)}
              required
            />
            <Field
              name="futureLeaveDays"
              label="Synthetic future leave days"
              type="number"
              defaultValue={String(d.policy?.futureLeaveDays ?? 90)}
              required
            />
            <Field name="reason" label="Policy change reason" required />
            <Save busy={busy}>Version synthetic policy</Save>
          </form>
        </details>
      )}
    </Frame>
  );
}
function Review({
  label,
  busy,
  onSubmit,
}: {
  label: string;
  busy: boolean;
  onSubmit: (f: Record<string, FormDataEntryValue>) => Promise<unknown>;
}) {
  return (
    <form
      {...safeForm}
      onSubmit={async (e) => {
        e.preventDefault();
        await onSubmit(values(e.currentTarget));
      }}
    >
      <Field name="decision" label={`${label} decision`}>
        <select name="decision">
          <option>Approved</option>
          <option>Rejected</option>
        </select>
      </Field>
      <Field name="reason" label={`${label} review reason`} required />
      <Save busy={busy}>Review {label.toLowerCase()}</Save>
    </form>
  );
}
