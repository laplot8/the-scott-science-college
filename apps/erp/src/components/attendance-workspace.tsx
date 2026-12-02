'use client';
import { useState, Fragment } from 'react';
import { staffSelfService, staffStatus, StaffEmployeeHistory } from './staff-presentation';
import type { attendanceView } from '@/server/attendance/service';
import { attendanceStatuses, statusCounts, type Status } from '@/server/attendance/schema';
import { Field, Feedback, Save, safeForm, useDomainAction } from './domain-forms';
import { useDomainView } from './use-domain-view';
import { AttendanceBadge, attendanceSelection, AttendanceSummary } from './attendance-overview';
import { addDays } from '@/server/scheduling/schema';
import { teachingDate } from './teaching-presentation';

const attendanceAreas = [
  ['daily', 'Daily attendance'],
  ['employees', 'Employee attendance'],
  ['leave', 'Leave'],
  ['review', 'Review and history'],
] as const;
type Area = (typeof attendanceAreas)[number][0];
type View = Awaited<ReturnType<typeof attendanceView>>;
type Roster = Awaited<ReturnType<typeof import('@/server/attendance/service').attendanceRoster>>;
type Preview = {
  id: string;
  version: number;
  sessionId: string;
  rows: { studentId: string; code: string; name: string; status: Status }[];
  counts: ReturnType<typeof statusCounts>;
  expiresAt: string;
  reason: string;
};
const values = (f: HTMLFormElement) => Object.fromEntries(new FormData(f));
export function AttendanceWorkspace({
  csrf,
  actions,
  userId,
  staffPresentation = false,
  studentPerspective = false,
  today = '',
}: {
  csrf: string;
  actions: string[];
  userId: string;
  staffPresentation?: boolean;
  studentPerspective?: boolean;
  today?: string;
}) {
  const view = useDomainView<View>('attendance', 'view'),
    action = useDomainAction('attendance', csrf),
    [lessonId, setLessonId] = useState(''),
    [preview, setPreview] = useState<Preview | null>(null),
    [correctionSession, setCorrectionSession] = useState(''),
    [selectedArea, setSelectedArea] = useState<Area | null>(null),
    [date, setDate] = useState(today),
    [section, setSection] = useState('');
  const d = view.data,
    busy = action.busy || view.loading,
    has = (a: string) => actions.includes(a);
  const canTake = has('attendance.take');
  const roster = useDomainView<Roster>('attendance', `roster/${lessonId}`, canTake && !!lessonId);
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
  const firstDate = today && d.policy ? addDays(today, -d.policy.initialBackdateDays) : '';
  const lockedLessons = new Set(
    d.sessions.filter(({ state }) => state === 'Locked').map(({ occurrenceId }) => occurrenceId),
  );
  const availableLessons = d.lessons.filter(
    ({ id, date }) =>
      !lockedLessons.has(id) && (!today || date <= today) && (!firstDate || date >= firstDate),
  );
  const canMonitor = has('attendance.monitor');
  const canManageEmployees =
    canMonitor || has('attendance.employee.record') || has('attendance.employee.verify');
  const hasOwnEmployeeHistory =
    d.employees.some((row) => row.ownerId === userId) ||
    d.employeeCorrections.some((correction) => correction.ownerId === userId);
  const available = {
    daily: studentPerspective || canTake || canMonitor || d.studentRows.length > 0,
    employees: canManageEmployees || hasOwnEmployeeHistory,
    leave: has('leave.request') || has('leave.review') || d.leaves.length > 0,
    review:
      has('attendance.correct.request') ||
      canMonitor ||
      has('attendance.policy') ||
      d.corrections.length > 0,
  };
  const visibleAreas = attendanceAreas.filter(([id]) => available[id]);
  const active = selectedArea && available[selectedArea] ? selectedArea : visibleAreas[0]?.[0];
  const show = (id: Area) => (staffView ? id === 'employees' || id === 'leave' : active === id);
  const selection = attendanceSelection(d, date, section);
  const visibleSessions = d.sessions.filter(
    (session) => (!date || session.date === date) && (!section || session.sectionId === section),
  );
  function changeDate(next: string) {
    setDate(next);
    setSection('');
  }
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
      <section className="academic-panel">
        <h2
          id={staffView ? 'staff-attendance-history' : undefined}
          tabIndex={staffView ? -1 : undefined}
        >
          {canManageEmployees ? 'Teacher and staff attendance' : 'My attendance history'}
        </h2>
        <p>
          {!canManageEmployees ? (
            'Your attendance entries and their verification status.'
          ) : (
            <>
              View Teacher and Staff records separately from student attendance. An office entry
              requires independent verification.
            </>
          )}
        </p>
        {has('attendance.employee.record') && (
          <details className="academic-task">
            <summary>Record employee attendance</summary>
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
          </details>
        )}
        {!canManageEmployees ? (
          <StaffEmployeeHistory data={d} userId={userId} />
        ) : (
          <>
            {d.employees.length ? (
              d.employees.map((r) => (
                <article className="record-block" key={r._id} data-id={r._id}>
                  <div className="academic-record-heading">
                    <h3>{employeeName(r.personId)}</h3>
                    <AttendanceBadge status={r.status} />
                  </div>
                  <p>
                    {r.kind} · {r.date} · {r.state} · v{r.version}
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
      {!staffView && (
        <div className="attendance-navigation">
          {visibleAreas.length > 0 && (
            <nav className="academic-nav" aria-label="Attendance work areas">
              {visibleAreas.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active === id}
                  onClick={() => {
                    setSelectedArea(id);
                    if (id !== 'daily') setPreview(null);
                  }}
                >
                  {id === 'employees' && !canManageEmployees ? 'My attendance' : label}
                </button>
              ))}
            </nav>
          )}
          <button
            className="attendance-refresh"
            type="button"
            onClick={view.reload}
            disabled={busy}
          >
            Refresh attendance
          </button>
        </div>
      )}
      {!staffView && !active && (
        <p className="academic-empty">
          No attendance or leave records are available to this account.
        </p>
      )}
      {show('daily') && (
        <section
          className="academic-panel attendance-daily"
          aria-labelledby="attendance-daily-title"
        >
          <div className="academic-record-heading">
            <div>
              <h2 id="attendance-daily-title">
                {studentPerspective ? 'My recorded attendance' : 'Daily student attendance'}
              </h2>
              <p>School dates use Asia/Karachi. A missing entry does not count as an absence.</p>
            </div>
          </div>
          {canTake && (
            <details className="academic-task">
              <summary>Mark attendance</summary>
              <p>Choose a lesson, tick the absent students, then review and save.</p>
              <form
                {...safeForm}
                onChange={() => setPreview(null)}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  const reason = String(f.get('reason') ?? '').trim();
                  const result = await action.run<Omit<Preview, 'reason'>>(
                    'preview',
                    { occurrenceId: lessonId, absentCodes: f.getAll('absent'), reason },
                    'POST',
                    'Ready for review. Confirm to record attendance.',
                  );
                  if (result) setPreview({ ...result, reason });
                }}
              >
                <Field name="occurrenceId" label="Assigned lesson">
                  <select
                    name="occurrenceId"
                    required
                    value={lessonId}
                    disabled={busy}
                    onChange={(event) => setLessonId(event.currentTarget.value)}
                  >
                    <option value="">Choose a lesson</option>
                    {availableLessons.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.date} · {o.section} · {o.subject}
                      </option>
                    ))}
                  </select>
                </Field>
                {!availableLessons.length && <p>No assigned lessons are open for attendance.</p>}
                {roster.loading && <p role="status">Loading class list…</p>}
                {roster.error && (
                  <div>
                    <Feedback error={roster.error} message="" />
                    <button type="button" onClick={roster.reload}>
                      Reload class list
                    </button>
                  </div>
                )}
                {roster.data && !roster.loading && (
                  <fieldset key={lessonId} className="attendance-roster" disabled={busy}>
                    <legend>Who was absent?</legend>
                    <p>Other students are marked present. Approved leave is shown below.</p>
                    {roster.data.map((row) => (
                      <label key={row.studentId} className="attendance-roster-row">
                        <input
                          type="checkbox"
                          name="absent"
                          value={row.code}
                          disabled={row.status === 'Leave'}
                          aria-label={`Mark ${row.name} (${row.code}) absent`}
                        />
                        <span>
                          {row.name} · {row.code}
                        </span>
                        {row.status === 'Leave' && <span>Approved leave</span>}
                      </label>
                    ))}
                  </fieldset>
                )}
                <Field name="reason" label="Attendance entry reason">
                  <input name="reason" required minLength={5} maxLength={300} readOnly={busy} />
                </Field>
                <Save busy={busy || roster.loading || !roster.data}>Review attendance</Save>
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
                    aria-label="Attendance preview"
                    tabIndex={0}
                  >
                    <table className="attendance-preview-table">
                      <caption>Attendance preview</caption>
                      <thead>
                        <tr>
                          <th scope="col">Student</th>
                          <th scope="col">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.rows.map((r) => (
                          <tr key={r.studentId}>
                            <td>
                              {r.name}
                              <br />
                              <small>{r.code}</small>
                            </td>
                            <td>
                              <AttendanceBadge status={r.status} />
                            </td>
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
                            reason: preview.reason,
                          },
                          'Attendance confirmed and locked. Guardian delivery remains blocked.',
                        )
                      ) {
                        setPreview(null);
                        setLessonId('');
                      }
                    }}
                  >
                    <label className="check">
                      <input type="checkbox" required />I reviewed the complete dated roster and
                      confirm these statuses
                    </label>
                    <Save busy={busy}>Confirm and lock attendance</Save>
                  </form>
                  <button disabled={busy} onClick={() => setPreview(null)}>
                    Discard preview
                  </button>
                </article>
              )}
            </details>
          )}
          <div className="attendance-filters">
            <Field name="attendanceDate" label="Attendance date">
              <input
                type="date"
                value={date}
                onChange={(event) => changeDate(event.target.value)}
              />
            </Field>
            {selection.sections.size > 1 && (
              <Field name="attendanceSection" label="Recorded class or section">
                <select value={section} onChange={(event) => setSection(event.target.value)}>
                  <option value="">All recorded sections</option>
                  {[...selection.sections].map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {date && (
              <button type="button" onClick={() => changeDate('')}>
                All loaded dates
              </button>
            )}
            {selection.latestDate && date !== selection.latestDate && (
              <button type="button" onClick={() => changeDate(selection.latestDate)}>
                Latest recorded date
              </button>
            )}
          </div>
          <AttendanceSummary counts={selection.counts} />
          {selection.visible.length ? (
            <div
              className="table-wrap attendance-records"
              role="region"
              aria-label="Attendance records; scroll horizontally"
              tabIndex={0}
            >
              <table className="attendance-table">
                <caption>Authorized attendance records</caption>
                <thead>
                  <tr>
                    <th scope="col">Date and lesson</th>
                    <th scope="col">Student</th>
                    <th scope="col">Status</th>
                    <th scope="col">Revision</th>
                  </tr>
                </thead>
                <tbody>
                  {selection.visible.map(({ row, session, lesson }) => (
                    <tr key={row._id}>
                      <td>
                        {session ? (
                          <time dateTime={session.date}>{teachingDate(session.date)}</time>
                        ) : (
                          'Historical session'
                        )}
                        {lesson && (
                          <small>
                            {lesson.section} · {lesson.subject}
                          </small>
                        )}
                      </td>
                      <td>{studentName(row.studentId)}</td>
                      <td>
                        <AttendanceBadge status={row.status} />
                      </td>
                      <td>{row.version}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="academic-empty" role="status">
              <strong>No attendance recorded in this view.</strong>
              <p>
                {date
                  ? 'Choose another school date or view all loaded dates.'
                  : 'Entries will appear here when they are recorded and available to your account.'}
              </p>
            </div>
          )}
          {(canMonitor || canTake) && visibleSessions.length > 0 && (
            <details className="academic-task">
              <summary>Recorded session history</summary>
              <ul>
                {visibleSessions.map((session) => (
                  <li key={session._id}>
                    {session.date} · {session.state} · Revision {session.version}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}
      {staffView && (
        <div className="attendance-navigation">
          <nav className="staff-section-links" aria-label="My attendance and leave sections">
            <a href="#staff-attendance-history">Attendance history</a>
            <a href="#staff-leave-requests">Leave requests</a>
          </nav>
          <button
            className="attendance-refresh"
            type="button"
            onClick={view.reload}
            disabled={busy}
          >
            Refresh attendance
          </button>
        </div>
      )}
      {show('employees') && employeeAttendance()}
      {show('review') && (
        <div className="academic-panel attendance-review">
          <h2>Review and history</h2>
          <p>
            Confirmed attendance is locked. Corrections and policy changes follow their existing
            review rules.
          </p>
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
                          {s.date} ·{' '}
                          {d.lessons.find((lesson) => lesson.id === s.occurrenceId)?.subject ??
                            `Session ${s._id.slice(0, 8)}`}{' '}
                          · v{s.version}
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
          {has('attendance.monitor') && (
            <section>
              <h2>Pending alert and analysis events</h2>
              <p>
                Guardian delivery is BlockedConfiguration. Internal teacher absence/replacement
                events are queued, not sent messages or assigned lectures.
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
              <summary>Attendance policy settings</summary>
              <p>
                Policy revision {d.policy?.version ?? 'pending'} ·{' '}
                {d.policy?.mode ?? 'PolicyPending'} mode. Initial backdate window:{' '}
                {d.policy?.initialBackdateDays ?? 'unavailable'} days.
              </p>
              <p>Attendance policies apply to lesson recording and leave scheduling.</p>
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
                <Field name="mode" label="Attendance mode">
                  <select name="mode" defaultValue={d.policy?.mode ?? 'Period'}>
                    <option>Period</option>
                    <option>Day</option>
                  </select>
                </Field>
                <Field
                  name="initialBackdateDays"
                  label="Initial backdate window (days)"
                  type="number"
                  defaultValue={String(d.policy?.initialBackdateDays ?? 7)}
                  required
                />
                <Field
                  name="correctionDays"
                  label="Correction window (days)"
                  type="number"
                  defaultValue={String(d.policy?.correctionDays ?? 30)}
                  required
                />
                <Field
                  name="futureLeaveDays"
                  label="Future leave window (days)"
                  type="number"
                  defaultValue={String(d.policy?.futureLeaveDays ?? 90)}
                  required
                />
                <Field name="reason" label="Policy change reason" required />
                <Save busy={busy}>Save attendance policy</Save>
              </form>
            </details>
          )}
        </div>
      )}
      {show('leave') && (
        <section className="academic-panel attendance-leave">
          <h2
            id={staffView ? 'staff-leave-requests' : undefined}
            tabIndex={staffView ? -1 : undefined}
          >
            Leave requests and notes
          </h2>
          <p>Pending requests do not change attendance. The end date is exclusive.</p>
          {d.people.length > 0 && has('leave.request') ? (
            <details className="academic-task">
              <summary>New leave request</summary>
              <p>Provide details and reason for your leave request.</p>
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
            </details>
          ) : (
            <p>
              {!has('leave.request')
                ? 'Leave requests are unavailable with your current permissions.'
                : 'No linked Student, Teacher or Staff profile for a personal leave request.'}
            </p>
          )}
          {d.leaves.length ? (
            d.leaves.map((l) => (
              <article className="record-block" key={l._id}>
                <p>
                  {l.personKind} · {l.start} to {l.end} ·{' '}
                  {staffView ? staffStatus(l.state) : l.state}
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
                {l.ownerId === userId && has('leave.request') && (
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
