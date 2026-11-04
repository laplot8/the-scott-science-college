'use client';
import { useEffect, useState, Fragment, type FormEvent } from 'react';
import { TeachingTimetable } from './teaching-presentation';
import {
  settingKinds,
  addDays,
  clock,
  minutes,
  type Setting,
  type SettingInput,
  type Timetable,
  type LessonSlot,
  type Occurrence,
} from '@/server/scheduling/schema';
import {
  domainApi,
  Field,
  Feedback,
  Save,
  safeForm,
  useDomainAction,
  useHydrated,
} from './domain-forms';
type Choice = { id: string; kind: string; code: string; name: string; state?: string };
type AllocationChoice = {
  id: string;
  version: number;
  teacherId: string;
  sectionId: string;
  subjectId: string;
  offeringId: string;
  start: string;
  end: string;
  eligibilityId?: string;
  teacherName: string;
  sectionName: string;
  subjectName: string;
};
type Choices = { records: Choice[]; allocations: AllocationChoice[] };
type Week = {
  start: string;
  end: string;
  timezone: string;
  rows: Omit<Occurrence, 'teacherUserId' | 'schoolId' | 'eligibilityId' | 'eligibilityVersion'>[];
};
type Candidate = { teacherId: string; name: string; available: boolean; reasons: string[] };
function data(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form));
}
export function SchedulingWorkspace({
  csrf,
  manage,
  publish,
  availability,
  teaching = false,
  studying = false,
  today,
}: {
  csrf: string;
  manage: boolean;
  publish: boolean;
  availability: boolean;
  teaching?: boolean;
  studying?: boolean;
  today: string;
}) {
  const hydrated = useHydrated(),
    action = useDomainAction('scheduling', csrf);
  const [start, setStart] = useState(today),
    [sectionId, setSectionId] = useState(''),
    [teacherId, setTeacherId] = useState(''),
    [versionId, setVersionId] = useState(''),
    [epoch, setEpoch] = useState(0),
    [mode, setMode] = useState('Week cards');
  const [week, setWeek] = useState<Week | null>(null),
    [readError, setReadError] = useState(''),
    [adminError, setAdminError] = useState(''),
    [adminEpoch, setAdminEpoch] = useState(-1),
    [catalog, setCatalog] = useState<Choices>({ records: [], allocations: [] }),
    [resources, setResources] = useState<Setting[]>([]),
    [publications, setPublications] = useState<Timetable[]>([]),
    [kind, setKind] = useState<SettingInput['kind']>('Period'),
    [resourcePage, setResourcePage] = useState(1),
    [editSetting, setEditSetting] = useState<Setting | null>(null),
    [draftId, setDraftId] = useState(''),
    [slots, setSlots] = useState<LessonSlot[]>([]),
    [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [reply, setReply] = useState<{ key: string; week: Week } | null>(null);
  const query = new URLSearchParams({
      start,
      ...(sectionId ? { sectionId } : {}),
      ...(teacherId ? { teacherId } : {}),
      ...(versionId ? { versionId } : {}),
    }).toString(),
    queryKey = `${query}:${epoch}`,
    loading = reply?.key !== queryKey;
  useEffect(() => {
    let current = true;
    domainApi<Week>('scheduling', `week?${query}`)
      .then((result) => {
        if (current) {
          setWeek(result);
          setReply({ key: queryKey, week: result });
          setReadError('');
        }
      })
      .catch((e) => {
        if (current) {
          setReadError((e as Error).message);
          setReply({
            key: queryKey,
            week: { start: '', end: '', timezone: 'Asia/Karachi', rows: [] },
          });
          setWeek(null);
        }
      });
    return () => {
      current = false;
    };
  }, [query, queryKey]);
  useEffect(() => {
    if (!manage) return;
    let current = true;
    async function loadChoices() {
      const catalog: Choices = { records: [], allocations: [] };
      for (const part of ['records', 'allocations'] as const) {
        let after: string | null = null;
        do {
          if (!current) return catalog;
          const page: Choices & { nextCursor: string | null } = await domainApi<
            Choices & { nextCursor: string | null }
          >(
            'scheduling',
            `choices?part=${part}${after ? '&after=' + encodeURIComponent(after) : ''}`,
          );
          if (part === 'records') catalog.records.push(...page.records);
          else catalog.allocations.push(...page.allocations);
          after = page.nextCursor;
          if (catalog[part].length > 10000 || (after && catalog[part].length >= 10000))
            throw new Error(
              'Narrow scheduler relations before loading more than10000 choices per source.',
            );
        } while (after);
      }
      return catalog;
    }
    async function loadResources() {
      const rows: Setting[] = [];
      let after: string | null = null;
      do {
        if (!current) return [];
        const page: { rows: Setting[]; nextCursor: string | null } = await domainApi<{
          rows: Setting[];
          nextCursor: string | null;
        }>('scheduling', `settings${after ? '?after=' + encodeURIComponent(after) : ''}`);
        rows.push(...page.rows);
        after = page.nextCursor;
        if (rows.length > 10000 || (after && rows.length >= 10000))
          throw new Error(
            'Narrow the scheduling catalog before loading more than 10000 references.',
          );
      } while (after);
      return rows.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime() ||
          a._id.localeCompare(b._id),
      );
    }
    Promise.all([loadChoices(), loadResources(), domainApi<Timetable[]>('scheduling', 'versions')])
      .then(([c, s, v]) => {
        if (current) {
          setCatalog(c);
          setResources(s);
          setPublications(v);
          setAdminEpoch(epoch);
          setAdminError('');
        }
      })
      .catch((e) => {
        if (current) setAdminError((e as Error).message);
      });
    return () => {
      current = false;
    };
  }, [manage, epoch]);
  async function refresh() {
    setEpoch((n) => n + 1);
  }
  const busy = action.busy || (manage && adminEpoch !== epoch);
  function recordSelect(
    name: string,
    label: string,
    recordKind: string,
    selected = '',
    required = true,
  ) {
    return (
      <Field name={name} label={label}>
        <select name={name} defaultValue={selected} required={required}>
          <option value="">Choose {label.toLowerCase()}</option>
          {catalog.records
            .filter((r) => r.kind === recordKind)
            .map((r) => (
              <option key={r.id} value={r.id}>
                {r.code} · {r.name}
              </option>
            ))}
        </select>
      </Field>
    );
  }
  function resourceSelect(
    name: string,
    label: string,
    k: SettingInput['kind'],
    selected = '',
    required = true,
  ) {
    return (
      <Field name={name} label={label}>
        <select name={name} defaultValue={selected} required={required}>
          <option value="">Choose {label.toLowerCase()}</option>
          {resources
            .filter((r) => r.data.kind === k && r.active)
            .map((r) => (
              <option key={r._id} value={r._id}>
                {r.data.code} · {r.data.name}
              </option>
            ))}
        </select>
      </Field>
    );
  }
  const draft = publications.find((v) => v._id === draftId);
  async function submitSetting(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = data(e.currentTarget),
      input: Record<string, unknown> = {
        kind,
        code: v.code,
        name: v.name,
        source: 'SyntheticLocal',
      };
    if (['Period', 'SchoolDayCalendar'].includes(kind)) input.yearId = v.yearId;
    if (['Period', 'TeacherDayAvailability'].includes(kind)) {
      input.startMinute = minutes(String(v.startTime));
      input.endMinute = minutes(String(v.endTime));
    }
    if (['SchoolDayCalendar', 'TeacherDayAvailability'].includes(kind)) {
      input.date = v.date;
      input.status = v.status;
    }
    if (['TeacherEligibility', 'TeacherDayAvailability'].includes(kind))
      input.teacherId = v.teacherId;
    if (kind === 'TeacherEligibility') {
      input.subjectId = v.subjectId;
      input.start = v.start;
      input.end = v.end;
      input.verified = v.verified === 'on';
    }
    if (
      await action.run(
        editSetting ? `settings/${editSetting._id}` : 'settings',
        {
          data: input,
          reason: v.reason,
          active: v.active !== 'false',
          ...(editSetting ? { expectedVersion: editSetting.version } : {}),
        },
        editSetting ? 'PATCH' : 'POST',
      )
    ) {
      setEditSetting(null);
      setResourcePage(1);
      await refresh();
    }
  }
  const localSections = Array.from(
      new Map((week?.rows ?? []).map((o) => [o.sectionId, o.sectionName])),
    ),
    localTeachers = Array.from(
      new Map((week?.rows ?? []).map((o) => [o.teacherId, o.teacherName])),
    );
  const Frame = teaching || studying ? 'div' : Fragment;
  return (
    <Frame
      {...(teaching || studying
        ? {
            className: `teacher-experience teaching-schedule${studying ? ' student-experience' : ''}`,
          }
        : {})}
    >
      <Feedback error={action.error || readError || adminError} message={action.message} />
      {(readError || adminError) && (
        <button className="no-print" disabled={action.busy} onClick={() => setEpoch((n) => n + 1)}>
          Reload scheduling data
        </button>
      )}
      <section className="schedule-read">
        <h2>Weekly schedule</h2>
        <p>
          Asia/Karachi · local dates and school clock times.{' '}
          {versionId ? 'Historical publication selected.' : 'Current published versions only.'}
        </p>
        <form
          {...safeForm}
          className="filter-form no-print"
          onSubmit={(e) => {
            e.preventDefault();
            const v = data(e.currentTarget);
            setStart(String(v.start));
            setSectionId(String(v.sectionId ?? ''));
            setTeacherId(String(v.teacherId ?? ''));
            setVersionId(String(v.versionId ?? ''));
            setEpoch((n) => n + 1);
          }}
        >
          <Field
            key={start}
            name="start"
            label="Week starting"
            type="date"
            defaultValue={start}
            required
          />
          <Field name="sectionId" label="Schedule section">
            <select name="sectionId" defaultValue="">
              <option value="">All authorized sections</option>
              {(manage
                ? catalog.records
                    .filter((r) => r.kind === 'GradeSection')
                    .map((r) => [r.id, r.name])
                : localSections
              ).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
          <Field name="teacherId" label="Schedule teacher">
            <select name="teacherId" defaultValue="">
              <option value="">All authorized teachers</option>
              {(manage
                ? catalog.records.filter((r) => r.kind === 'Teacher').map((r) => [r.id, r.name])
                : localTeachers
              ).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
          {manage && (
            <Field name="versionId" label="Publication history">
              <select name="versionId" defaultValue="">
                <option value="">Current publication</option>
                {publications
                  .filter((v) => v.state !== 'Draft')
                  .map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.name} · {v.state} · {v.start}
                    </option>
                  ))}
              </select>
            </Field>
          )}
          <Save busy={loading}>Load week</Save>
        </form>
        <div className="actions no-print">
          <button disabled={!hydrated || loading} onClick={() => setStart((s) => addDays(s, -7))}>
            Previous week
          </button>
          <button disabled={!hydrated || loading} onClick={() => setStart((s) => addDays(s, 7))}>
            Next week
          </button>
          <button
            disabled={!hydrated || loading}
            onClick={() => setMode((m) => (m === 'Week cards' ? 'List' : 'Week cards'))}
          >
            {mode === 'Week cards' ? 'Show list' : 'Show week cards'}
          </button>
          <button
            disabled={!hydrated || loading || !week?.rows.length}
            onClick={() => window.print()}
          >
            Print schedule
          </button>
        </div>
        {loading ? (
          <p role="status">Loading authorized schedule…</p>
        ) : (
          week &&
          (teaching || studying ? (
            <TeachingTimetable week={week} start={start} mode={mode} />
          ) : (
            <>
              <p>
                {week.start} to {week.end} (exclusive) · {week.rows.length} authorized lessons.
              </p>
              {week.rows.length === 0 ? (
                <p>No published lessons in your authorized scope for this week.</p>
              ) : mode === 'List' ? (
                <div className="table-wrap">
                  <table>
                    <caption>Authorized weekly lessons</caption>
                    <thead>
                      <tr>
                        <th>Date/time</th>
                        <th>Section/subject</th>
                        <th>Teacher/room</th>
                      </tr>
                    </thead>
                    <tbody>
                      {week.rows.map((o) => (
                        <tr key={o._id}>
                          <td>
                            {o.date} {clock(o.startMinute)}–{clock(o.endMinute)}
                          </td>
                          <td>
                            {o.sectionName} · {o.subjectName}
                          </td>
                          <td>
                            {o.teacherName} · {o.roomName ?? 'No room specified'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="week-grid">
                  {Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((date) => (
                    <article key={date} className="day-column">
                      <h3>{date}</h3>
                      {week.rows.filter((o) => o.date === date).length ? (
                        week.rows
                          .filter((o) => o.date === date)
                          .map((o) => (
                            <div key={o._id} className="lesson">
                              <strong>
                                {clock(o.startMinute)}–{clock(o.endMinute)}
                              </strong>
                              <p>
                                {o.subjectName}
                                <br />
                                {o.sectionName}
                                <br />
                                {o.teacherName}
                                <br />
                                {o.roomName ?? 'No room specified'}
                              </p>
                            </div>
                          ))
                      ) : (
                        <p>No authorized lesson.</p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </>
          ))
        )}
      </section>
      {manage && (
        <div className="no-print">
          <details>
            <summary>Calendar, periods, rooms and eligibility</summary>
            <p>
              These are synthetic local declarations. No live academic calendar, absence policy or
              qualification is inferred.
            </p>
            <Field name="setting-kind" label="Scheduling setting type">
              <select
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value as SettingInput['kind']);
                  setResourcePage(1);
                  setEditSetting(null);
                }}
              >
                {settingKinds.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </Field>
            <form
              {...safeForm}
              key={`${kind}-${editSetting?._id ?? 'new'}`}
              onSubmit={submitSetting}
            >
              <h3>{editSetting ? 'Correct setting' : 'Create setting'}</h3>
              <Field
                name="code"
                label="Setting identifier (DEMO-)"
                defaultValue={editSetting?.data.code ?? ''}
                required
                readOnly={!!editSetting}
              />
              <Field
                name="name"
                label="Setting name (Synthetic …)"
                defaultValue={editSetting?.data.name ?? ''}
                required
              />
              {['Period', 'SchoolDayCalendar'].includes(kind) &&
                recordSelect(
                  'yearId',
                  'Setting academic year',
                  'AcademicYear',
                  editSetting && 'yearId' in editSetting.data ? editSetting.data.yearId : '',
                )}
              {['Period', 'TeacherDayAvailability'].includes(kind) && (
                <>
                  <Field
                    name="startTime"
                    label="Start clock time"
                    type="time"
                    defaultValue={
                      editSetting && 'startMinute' in editSetting.data
                        ? clock(editSetting.data.startMinute)
                        : ''
                    }
                    required
                  />
                  <Field
                    name="endTime"
                    label="End clock time"
                    type="time"
                    defaultValue={
                      editSetting && 'endMinute' in editSetting.data
                        ? clock(editSetting.data.endMinute)
                        : ''
                    }
                    required
                  />
                </>
              )}
              {['SchoolDayCalendar', 'TeacherDayAvailability'].includes(kind) && (
                <>
                  <Field
                    name="date"
                    label="Declared local date"
                    type="date"
                    defaultValue={
                      editSetting && 'date' in editSetting.data ? editSetting.data.date : ''
                    }
                    required
                  />
                  <Field name="status" label="Declaration status">
                    <select
                      name="status"
                      defaultValue={
                        editSetting && 'status' in editSetting.data ? editSetting.data.status : ''
                      }
                    >
                      {(kind === 'SchoolDayCalendar'
                        ? ['TeachingDay', 'Holiday']
                        : ['Available', 'Unavailable', 'Absent']
                      ).map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </Field>
                </>
              )}
              {['TeacherEligibility', 'TeacherDayAvailability'].includes(kind) &&
                recordSelect(
                  'teacherId',
                  'Declared teacher',
                  'Teacher',
                  editSetting && 'teacherId' in editSetting.data ? editSetting.data.teacherId : '',
                )}
              {kind === 'TeacherEligibility' && (
                <>
                  {recordSelect(
                    'subjectId',
                    'Eligibility subject',
                    'Subject',
                    editSetting?.data.kind === 'TeacherEligibility'
                      ? editSetting.data.subjectId
                      : '',
                  )}
                  <Field
                    name="start"
                    label="Eligibility start (inclusive)"
                    type="date"
                    defaultValue={
                      editSetting?.data.kind === 'TeacherEligibility' ? editSetting.data.start : ''
                    }
                    required
                  />
                  <Field
                    name="end"
                    label="Eligibility end (exclusive)"
                    type="date"
                    defaultValue={
                      editSetting?.data.kind === 'TeacherEligibility' ? editSetting.data.end : ''
                    }
                    required
                  />
                  <label className="check">
                    <input
                      type="checkbox"
                      name="verified"
                      defaultChecked={
                        editSetting?.data.kind === 'TeacherEligibility' && editSetting.data.verified
                      }
                    />
                    Verified synthetic evidence
                  </label>
                </>
              )}
              {editSetting && (
                <Field name="active" label="Setting active status">
                  <select name="active" defaultValue={String(editSetting.active)}>
                    <option value="true">Active</option>
                    <option value="false">Archived</option>
                  </select>
                </Field>
              )}
              <Field name="reason" label="Setting change reason" required />
              <Save busy={busy}>Save setting</Save>
              {editSetting && (
                <button type="button" onClick={() => setEditSetting(null)}>
                  Cancel setting edit
                </button>
              )}
            </form>
            <p>
              {resources.filter((r) => r.data.kind === kind).length} settings of this type · page{' '}
              {resourcePage}
            </p>
            <div className="actions">
              <button disabled={resourcePage <= 1} onClick={() => setResourcePage((p) => p - 1)}>
                Previous settings
              </button>
              <button
                disabled={resourcePage * 25 >= resources.filter((r) => r.data.kind === kind).length}
                onClick={() => setResourcePage((p) => p + 1)}
              >
                Next settings
              </button>
            </div>
            <div className="table-wrap">
              <table className="registry-table">
                <caption>Scheduling settings</caption>
                <thead>
                  <tr>
                    <th>Identifier/type</th>
                    <th>Name/status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {resources
                    .filter((r) => r.data.kind === kind)
                    .slice((resourcePage - 1) * 25, resourcePage * 25)
                    .map((r) => (
                      <tr key={r._id}>
                        <td>
                          {r.data.code} · {r.data.kind}
                        </td>
                        <td>
                          {r.data.name} · {r.active ? 'Active' : 'Archived'}
                        </td>
                        <td>
                          <button
                            onClick={() => {
                              setEditSetting(r);
                              setKind(r.data.kind);
                            }}
                          >
                            Edit {r.data.code}
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </details>
          <details>
            <summary>Verify dated teaching assignments</summary>
            <p>
              First allocate the teacher/subject in Academic registry. Bind an explicit verified
              eligibility interval before publishing lessons.
            </p>
            <form
              {...safeForm}
              onSubmit={async (e) => {
                e.preventDefault();
                const v = data(e.currentTarget),
                  a = catalog.allocations.find((a) => a.id === v.allocationId);
                if (
                  a &&
                  (await action.run('assignments', {
                    allocationId: a.id,
                    eligibilityId: v.eligibilityId,
                    expectedVersion: a.version,
                    reason: v.reason,
                  }))
                )
                  await refresh();
              }}
            >
              <Field name="allocationId" label="Teaching allocation">
                <select name="allocationId" required>
                  <option value="">Choose allocation</option>
                  {catalog.allocations.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.teacherName} · {a.sectionName} · {a.subjectName} ·{' '}
                      {a.eligibilityId ? 'Verified' : 'Needs evidence'}
                    </option>
                  ))}
                </select>
              </Field>
              {resourceSelect('eligibilityId', 'Verified dated eligibility', 'TeacherEligibility')}
              <Field name="reason" label="Assignment verification reason" required />
              <Save busy={busy}>Verify teaching assignment</Save>
            </form>
          </details>
          <section>
            <h2>Timetable editor</h2>
            <p>
              Drafts can be corrected before publication. Publishing rechecks calendar, eligibility
              and every teacher, section and room conflict. Limits:100 concrete lessons per version.
            </p>
            <form
              {...safeForm}
              onSubmit={async (e) => {
                e.preventDefault();
                const v = data(e.currentTarget);
                const result = await action.run<{ id: string }>('versions', {
                  yearId: v.yearId,
                  name: v.name,
                  start: v.start,
                  end: v.end,
                  ...(v.basedOn ? { basedOn: v.basedOn } : {}),
                  slots: [],
                  reason: v.reason,
                });
                if (result) {
                  setDraftId(result.id);
                  setSlots([]);
                  await refresh();
                }
              }}
            >
              {recordSelect('yearId', 'Timetable academic year', 'AcademicYear')}
              <Field name="name" label="Timetable name (Synthetic …)" required />
              <Field name="start" label="Timetable start (inclusive)" type="date" required />
              <Field name="end" label="Timetable end (exclusive)" type="date" required />
              <Field name="basedOn" label="Replace current publication">
                <select name="basedOn">
                  <option value="">New nonoverlapping window</option>
                  {publications
                    .filter((v) => v.state === 'Published')
                    .map((v) => (
                      <option key={v._id} value={v._id}>
                        {v.name} · {v.start} to {v.end}
                      </option>
                    ))}
                </select>
              </Field>
              <Field name="reason" label="Draft creation reason" required />
              <Save busy={busy}>Create draft timetable</Save>
            </form>
            <Field name="draft" label="Select draft to edit">
              <select
                value={draftId}
                onChange={(e) => {
                  setDraftId(e.target.value);
                  setSlots(publications.find((v) => v._id === e.target.value)?.slots ?? []);
                }}
              >
                <option value="">Choose draft</option>
                {publications
                  .filter((v) => v.state === 'Draft')
                  .map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.name} · v{v.version}
                    </option>
                  ))}
              </select>
            </Field>
            {draft?.state === 'Draft' && (
              <article className="record-block">
                <h3>Editing {draft.name}</h3>
                <form
                  {...safeForm}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = data(e.currentTarget);
                    setSlots((s) => [
                      ...s,
                      {
                        slotId: crypto.randomUUID(),
                        assignmentId: String(v.assignmentId),
                        date: String(v.date),
                        periodId: String(v.periodId),
                        ...(v.roomId ? { roomId: String(v.roomId) } : {}),
                      },
                    ]);
                    e.currentTarget.reset();
                  }}
                >
                  <Field name="assignmentId" label="Lesson teaching assignment">
                    <select name="assignmentId" required>
                      <option value="">Choose verified assignment</option>
                      {catalog.allocations
                        .filter((a) => !!a.eligibilityId)
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.teacherName} · {a.sectionName} · {a.subjectName}
                          </option>
                        ))}
                    </select>
                  </Field>
                  <Field name="date" label="Lesson local date" type="date" required />
                  {resourceSelect('periodId', 'Lesson period', 'Period')}
                  {resourceSelect('roomId', 'Lesson room', 'Room', '', false)}
                  <Save busy={busy || slots.length >= 100}>Add lesson to local draft</Save>
                </form>
                <p>{slots.length} draft lessons. Changes below remain local until Save draft.</p>
                {slots.map((s) => (
                  <p key={s.slotId}>
                    {s.date} ·{' '}
                    {resources.find((r) => r._id === s.periodId)?.data.name ?? s.periodId} ·{' '}
                    {catalog.allocations.find((a) => a.id === s.assignmentId)?.sectionName ??
                      'Historical section'}{' '}
                    <button onClick={() => setSlots((v) => v.filter((x) => x.slotId !== s.slotId))}>
                      Remove lesson {s.date}
                    </button>
                  </p>
                ))}
                <form
                  {...safeForm}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const v = data(e.currentTarget);
                    if (
                      await action.run(
                        `versions/${draft._id}`,
                        { expectedVersion: draft.version, name: v.name, slots, reason: v.reason },
                        'PATCH',
                      )
                    )
                      await refresh();
                  }}
                >
                  <Field
                    name="name"
                    label="Draft timetable name"
                    defaultValue={draft.name}
                    required
                  />
                  <Field name="reason" label="Draft save reason" required />
                  <Save busy={busy}>Save draft lessons</Save>
                </form>
                {publish && (
                  <form
                    {...safeForm}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (
                        await action.run(
                          `versions/${draft._id}/publish`,
                          { expectedVersion: draft.version, reason: data(e.currentTarget).reason },
                          'POST',
                          'Timetable published after collision checks.',
                        )
                      ) {
                        setDraftId('');
                        setSlots([]);
                        await refresh();
                      }
                    }}
                  >
                    <Field name="reason" label="Publication approval reason" required />
                    <Save busy={busy}>Publish saved timetable</Save>
                  </form>
                )}
              </article>
            )}
          </section>
          <details>
            <summary>Published and historical versions</summary>
            {publications
              .filter((v) => v.state !== 'Draft')
              .map((v) => (
                <article className="record-block" key={v._id}>
                  <h3>{v.name}</h3>
                  <p>
                    {v.start} to {v.end} · {v.state} · v{v.version}
                  </p>
                  <button
                    onClick={() => {
                      setStart(v.start);
                      setVersionId(v._id);
                    }}
                  >
                    View this publication
                  </button>
                  {publish && v.state === 'Superseded' && (
                    <form
                      {...safeForm}
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const values = data(e.currentTarget),
                          head = publications.find((h) => h._id === values.currentId);
                        if (
                          head &&
                          (await action.run(
                            `versions/${v._id}/restore`,
                            {
                              currentId: head._id,
                              expectedVersion: head.version,
                              reason: values.reason,
                            },
                            'POST',
                            'Historical lessons restored as a new validated publication.',
                          ))
                        )
                          await refresh();
                      }}
                    >
                      <Field name="currentId" label={`Current version to replace for ${v.name}`}>
                        <select name="currentId" required>
                          <option value="">Choose current matching window</option>
                          {publications
                            .filter(
                              (h) =>
                                h.state === 'Published' &&
                                h.yearId === v.yearId &&
                                h.start === v.start &&
                                h.end === v.end,
                            )
                            .map((h) => (
                              <option key={h._id} value={h._id}>
                                {h.name}
                              </option>
                            ))}
                        </select>
                      </Field>
                      <Field name="reason" label={`Restore reason for ${v.name}`} required />
                      <Save busy={busy}>Restore as new publication</Save>
                    </form>
                  )}
                </article>
              ))}
          </details>
        </div>
      )}
      {availability && (
        <section className="no-print">
          <h2>Replacement availability</h2>
          <p>
            Read-only lookup. Candidates are scoped to teachers declaring this subject.
            Busy/absent/unavailable/unqualified or unrecorded availability is excluded. No
            replacement or pay is assigned.
          </p>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              const v = data(e.currentTarget);
              try {
                const result = await domainApi<{ candidates: Candidate[] }>(
                  'scheduling',
                  `replacement-candidates?${new URLSearchParams(v as Record<string, string>)}`,
                );
                setCandidates(result.candidates);
              } catch (e) {
                action.setError((e as Error).message);
              }
            }}
          >
            {recordSelect('sectionId', 'Replacement section', 'GradeSection')}
            {resourceSelect('periodId', 'Replacement period', 'Period')}
            <Field name="date" label="Replacement local date" type="date" required />
            {recordSelect('subjectId', 'Replacement subject', 'Subject')}
            <Save busy={busy}>Check replacement availability</Save>
          </form>
          {candidates && (
            <div className="table-wrap">
              <table>
                <caption>Read-only candidate results</caption>
                <thead>
                  <tr>
                    <th>Teacher</th>
                    <th>Eligible now</th>
                    <th>Reasons</th>
                  </tr>
                </thead>
                <tbody>
                  {candidates.map((c) => (
                    <tr key={c.teacherId}>
                      <td>{c.name}</td>
                      <td>{c.available ? 'Available' : 'Excluded'}</td>
                      <td>{c.reasons.join(', ') || 'Verified subject and available interval'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </Frame>
  );
}
