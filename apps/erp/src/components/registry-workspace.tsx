'use client';
import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { StaffProfile } from './staff-presentation';
import { kinds, type Kind } from '@/server/registry/schema';
import { useDomainAction, Feedback, Field, Save, safeForm } from './domain-forms';
import { SearchField, useWorkspaceFilters } from './workspace-filters';
import { useDomainView } from './use-domain-view';
import {
  RegistryDrawer,
  RegistryRecordHistory,
  RegistryStatus,
  RegistryStudentDetails,
  useRegistryCatalog,
  type RegistryList,
  type RegistryRow,
  type EnrollmentRow,
} from './registry-directory';
import { WorkspaceIcon } from './workspace-icon';
import { BulkStudentIngestion } from './bulk-student-ingestion';

type Member = { id: string; code: string; name: string; enrollmentId: string };
type Preview = {
  accepted: number;
  rejected: number;
  created: number;
  rollback: string;
  rows: { row: number; code: string; name: string; valid: boolean; error: string }[];
};
type AccountChoice = { id: string; name: string; roles: string[] };
type AllocationRow = {
  _id: string;
  sectionId: string;
  subjectId: string;
  teacherName: string;
  sectionName: string;
  subjectName: string;
  validFrom: string;
  validUntil: string;
  revoked: boolean;
  version: number;
};
type Contact = {
  id: string;
  version: number;
  studentId: string;
  name: string;
  contact: string;
  consentStatus: string;
  consentScopes: string[];
};
type Panel = { mode: 'add'; kind: Kind } | { mode: 'view' | 'edit' | 'history'; row: RegistryRow };
const labels: Record<Kind, string> = {
  AcademicYear: 'Academic year',
  Term: 'Term',
  Program: 'Program',
  Grade: 'Grade',
  GradeSection: 'Section',
  Subject: 'Subject',
  ClassSubjectOffering: 'Subject offering',
  Student: 'Student',
  Teacher: 'Teacher',
  Staff: 'Staff',
};
const refFields: Partial<Record<Kind, [string, string, Kind][]>> = {
  Term: [['yearId', 'Academic year', 'AcademicYear']],
  Grade: [['programId', 'Program', 'Program']],
  GradeSection: [
    ['yearId', 'Academic year', 'AcademicYear'],
    ['gradeId', 'Grade', 'Grade'],
  ],
  ClassSubjectOffering: [
    ['sectionId', 'Section', 'GradeSection'],
    ['subjectId', 'Subject', 'Subject'],
  ],
};
const consentLabel = (scope: string) => (scope === 'AcademicUpdates' ? 'Academic updates' : scope);
const values = (form: HTMLFormElement) => Object.fromEntries(new FormData(form));

export function RegistryWorkspace({
  csrf,
  manage,
  guardian,
  rosterAllowed,
  staffPresentation = false,
  ownKind = 'Student',
  canViewAttendance = false,
  canCheckFeeStatus = false,
}: {
  csrf: string;
  manage: boolean;
  guardian: boolean;
  rosterAllowed: boolean;
  staffPresentation?: boolean;
  ownKind?: Kind;
  canViewAttendance?: boolean;
  canCheckFeeStatus?: boolean;
}) {
  const staffView = staffPresentation && !manage && !guardian && !rosterAllowed;
  const { values: filters, update: filter } = useWorkspaceFilters([
    'view',
    'kind',
    'q',
    'page',
    'active',
  ]);
  const views = [
    { key: 'students', label: manage ? 'Students' : 'My record', icon: '/registry', allowed: true },
    { key: 'enrollment', label: 'Enrollment & transfers', icon: '/accounts', allowed: manage },
    {
      key: 'classes',
      label: 'Classes & roster',
      icon: '/timetable',
      allowed: manage || rosterAllowed,
    },
    { key: 'guardians', label: 'Guardians', icon: '/account', allowed: guardian },
    { key: 'csv', label: 'CSV tools', icon: '/reports', allowed: manage },
  ].filter(({ allowed }) => allowed);
  const view = views.find(({ key }) => key === filters.get('view'))?.key ?? 'students';
  const kind = kinds.includes(filters.get('kind') as Kind)
    ? (filters.get('kind') as Kind)
    : manage
      ? 'Student'
      : staffView
        ? 'Staff'
        : ownKind;
  const q = filters.get('q') ?? '';
  const page = Number(filters.get('page') ?? 1);
  const active = filters.get('active') ?? 'true';
  const records = useDomainView<RegistryList>(
    'registry',
    'records?' + new URLSearchParams({ kind, q, page: String(page), active }),
    view === 'students',
  );
  const [panel, setPanel] = useState<Panel | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const directoryHeading = useRef<HTMLHeadingElement>(null);
  const [student, setStudent] = useState('');
  const [rosterQuery, setRosterQuery] = useState('');
  const [rosterSection, setRosterSection] = useState('');
  const [guardianStudent, setGuardianStudent] = useState('');
  const [protectedStudent, setProtectedStudent] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const edit = panel?.mode === 'edit' ? panel.row : null;
  const editorKind = panel?.mode === 'add' ? panel.kind : edit?.kind;
  const choiceKinds = !manage
    ? ''
    : view === 'enrollment'
      ? 'Student,GradeSection'
      : view === 'classes'
        ? 'Teacher,GradeSection,Subject,ClassSubjectOffering'
        : view === 'guardians'
          ? 'Student'
          : editorKind === 'Teacher'
            ? 'Subject'
            : editorKind
              ? (refFields[editorKind] ?? []).map(([, , referenceKind]) => referenceKind).join(',')
              : panel?.mode === 'view' && panel.row.kind === 'Student'
                ? 'GradeSection'
                : '';
  const {
    catalog,
    loading: choicesLoading,
    error: choicesError,
    reload: reloadChoices,
  } = useRegistryCatalog(choiceKinds);
  const accountRead = useDomainView<AccountChoice[]>(
    'registry',
    'account-choices',
    !!editorKind && ['Student', 'Teacher', 'Staff'].includes(editorKind),
  );
  const accounts = accountRead.data ?? [];
  const allocations = useDomainView<AllocationRow[]>('registry', 'allocations', view === 'classes');
  const allocated = view !== 'classes' || allocations.loading ? [] : (allocations.data ?? []);
  const membership = useDomainView<EnrollmentRow[]>(
    'registry',
    `history/${student}`,
    view === 'enrollment' && !!student,
  );
  const history = membership.loading ? [] : (membership.data ?? []);
  const roster = useDomainView<{ rows: Member[] }>(
    'registry',
    `roster?${rosterQuery}`,
    view === 'classes' && rosterAllowed && !!rosterQuery,
  );
  const members = !rosterQuery || roster.loading ? undefined : roster.data?.rows;
  const contactRead = useDomainView<Contact[]>(
    'registry',
    `guardians/${protectedStudent}`,
    view === 'guardians' && guardian && !!protectedStudent,
  );
  const contacts = contactRead.loading ? [] : (contactRead.data ?? []);
  const action = useDomainAction('registry', csrf);

  function choices(
    name: string,
    label: string,
    referenceKind: Kind,
    selected = '',
    required = true,
  ) {
    const rows = catalog[referenceKind] ?? [];
    return (
      <Field name={name} label={label}>
        <select name={name} defaultValue={selected} required={required}>
          <option value="">Choose {label.toLowerCase()}</option>
          {selected && !rows.some((row) => row.id === selected) && (
            <option value={selected}>Current selection</option>
          )}
          {rows.map((r) => (
            <option key={r.id} value={r.id}>
              {r.code} · {r.name}
            </option>
          ))}
        </select>
      </Field>
    );
  }

  async function submitRecord(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editorKind || choicesLoading || choicesError || accountRead.loading || accountRead.error)
      return;
    const v = values(e.currentTarget);
    const data: Record<string, unknown> = {
      kind: editorKind,
      code: v.code,
      name: v.name,
      source: 'SyntheticLocal',
    };
    for (const [field] of refFields[editorKind] ?? []) data[field] = v[field];
    if (['AcademicYear', 'Term', 'ClassSubjectOffering'].includes(editorKind)) {
      data.start = v.start;
      data.end = v.end;
    }
    if (editorKind === 'AcademicYear') data.state = v.state;
    if (['Student', 'Teacher', 'Staff'].includes(editorKind) && v.userId) data.userId = v.userId;
    if (editorKind === 'Teacher') {
      data.eligibleSubjectIds = new FormData(e.currentTarget).getAll('eligibleSubjectIds');
      data.eligibilityVerified = v.eligibilityVerified === 'on';
    }
    if (editorKind === 'Staff') data.jobTitle = v.jobTitle;
    const result = await action.run(
      edit ? `records/${edit.id}` : 'records',
      edit
        ? { data, active: v.active === 'true', expectedVersion: edit.version, reason: v.reason }
        : { data, reason: v.reason },
      edit ? 'PATCH' : 'POST',
    );
    if (result) {
      dialog.current?.close();
      if (edit) directoryHeading.current?.focus();
      records.reload();
    }
  }

  function openPanel(next: Panel) {
    action.setError('');
    setPanel(next);
  }

  function href(nextView: string) {
    const params = new URLSearchParams(filters);
    if (nextView === 'students') params.delete('view');
    else params.set('view', nextView);
    return '/registry' + (params.size ? `?${params}` : '');
  }

  const sections = [
    ...new Map(allocated.filter((a) => !a.revoked).map((a) => [a.sectionId, a])).values(),
  ];
  const subjects = [
    ...new Map(
      allocated
        .filter((a) => !a.revoked && a.sectionId === rosterSection)
        .map((a) => [a.subjectId, a]),
    ).values(),
  ];
  const directoryTitle = staffView
    ? 'Profile details'
    : !manage
      ? 'My registry profile'
      : kind === 'Student'
        ? 'Student directory'
        : `${labels[kind]} records`;
  const list = records.data;
  return (
    <div className={staffView ? 'staff-experience staff-profile' : 'registry-premium'}>
      {views.length > 1 && (
        <nav className="registry-views" aria-label="Registry views">
          {views.map(({ key, label, icon }) => (
            <Link
              key={key}
              href={href(key)}
              aria-current={view === key ? 'page' : undefined}
              prefetch={false}
              onClick={() => {
                setProtectedStudent('');
                action.setError('');
              }}
            >
              <WorkspaceIcon href={icon} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      )}
      <Feedback
        error={panel?.mode === 'edit' || panel?.mode === 'add' ? '' : action.error}
        message={action.message}
      />
      {view !== 'students' && (
        <>
          {choicesLoading && (
            <p role="status" className="registry-state">
              Loading record choices…
            </p>
          )}
          <Feedback error={choicesError} message="" />
        </>
      )}
      {view === 'students' && (
        <section className="registry-card registry-directory" aria-labelledby="records-title">
          <div className="registry-section-heading">
            <div>
              <h2 ref={directoryHeading} id="records-title" tabIndex={-1}>
                {directoryTitle}
              </h2>
              {manage && <p>Find a record, review its details or make an audited change.</p>}
            </div>
            {manage && (
              <button type="button" onClick={() => openPanel({ mode: 'add', kind })}>
                Add {labels[kind].toLowerCase()}
              </button>
            )}
          </div>
          <form
            {...safeForm}
            aria-label="Search registry records"
            className="registry-filters"
            onSubmit={(e) => {
              e.preventDefault();
              filter({ q: String(values(e.currentTarget).search ?? ''), page: 1 });
            }}
          >
            <SearchField
              name="search"
              label="Search name or identifier"
              value={q}
              onValue={(value) => filter({ q: value, page: 1 })}
            />
            <Save busy={records.loading}>Search</Save>
            <details
              className="registry-search-options"
              open={active !== 'true' || (manage && kind !== 'Student') || undefined}
            >
              <summary>Search filters</summary>
              {manage && (
                <Field name="kind" label="Record type">
                  <select
                    value={kind}
                    onChange={(e) => filter({ kind: e.currentTarget.value, page: 1 })}
                  >
                    {kinds.map((k) => (
                      <option key={k} value={k}>
                        {labels[k]}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <Field name="active" label="Record status">
                <select
                  value={active}
                  onChange={(e) => filter({ active: e.currentTarget.value, page: 1 })}
                >
                  <option value="true">Active</option>
                  <option value="false">Archived</option>
                  <option value="all">All</option>
                </select>
              </Field>
            </details>
          </form>
          {records.loading ? (
            <p className="registry-state" role="status">
              Loading authorized records…
            </p>
          ) : records.error ? (
            <div className="registry-state">
              <Feedback error={records.error} message="" />
              <button type="button" className="secondary" onClick={records.reload}>
                Try again
              </button>
            </div>
          ) : (
            list && (
              <>
                <p className="registry-results" role="status">
                  <strong>{list.total.toLocaleString('en-PK')}</strong>{' '}
                  {kind === 'Student'
                    ? list.total === 1
                      ? 'matching student'
                      : 'matching students'
                    : list.total === 1
                      ? 'matching record'
                      : 'matching records'}
                  <span>Page {list.page}</span>
                </p>
                {list.rows.length ? (
                  staffView ? (
                    <div className="staff-profile-list">
                      {list.rows.map((row) => (
                        <StaffProfile key={row.id} record={row} />
                      ))}
                    </div>
                  ) : (
                    <table className="registry-table" role="table">
                      <caption className="visually-hidden">{labels[kind]} records</caption>
                      <thead role="rowgroup">
                        <tr role="row">
                          <th scope="col" role="columnheader">
                            Name
                          </th>
                          <th scope="col" role="columnheader">
                            Identifier
                          </th>
                          <th scope="col" role="columnheader">
                            Status
                          </th>
                          <th scope="col" role="columnheader">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody role="rowgroup">
                        {list.rows.map((row) => (
                          <tr role="row" key={row.id}>
                            <td
                              role="cell"
                              className="registry-row-name"
                              id={`record-name-${row.id}`}
                            >
                              <span className="registry-symbol">
                                <WorkspaceIcon href="/registry" />
                              </span>
                              <strong>{row.name}</strong>
                            </td>
                            <td
                              role="cell"
                              className="registry-row-code"
                              id={`record-code-${row.id}`}
                            >
                              {row.code}
                            </td>
                            <td role="cell" className="registry-row-status">
                              <RegistryStatus active={row.active} />
                            </td>
                            <td role="cell" className="registry-row-actions">
                              <div>
                                <button
                                  type="button"
                                  className="secondary"
                                  aria-describedby={`record-name-${row.id} record-code-${row.id}`}
                                  onClick={() => openPanel({ mode: 'view', row })}
                                >
                                  View
                                </button>
                                {manage && (
                                  <>
                                    <button
                                      type="button"
                                      className="secondary"
                                      aria-describedby={`record-name-${row.id} record-code-${row.id}`}
                                      onClick={() => openPanel({ mode: 'edit', row })}
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      className="secondary"
                                      aria-describedby={`record-name-${row.id} record-code-${row.id}`}
                                      onClick={() => openPanel({ mode: 'history', row })}
                                    >
                                      History
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )
                ) : (
                  <div className="registry-state">
                    <h3>No matching records</h3>
                    <p>Try another name, identifier or status.</p>
                    {(q || active !== 'true') && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => filter({ q: null, active: null, page: 1 })}
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                )}
                {(list.page > 1 || list.total > list.limit) && (
                  <nav className="registry-pagination" aria-label="Registry result pages">
                    <button
                      className="secondary"
                      disabled={list.page <= 1}
                      onClick={() => filter({ page: list.page - 1 })}
                    >
                      Previous page
                    </button>
                    <button
                      className="secondary"
                      disabled={list.page * list.limit >= list.total}
                      onClick={() => filter({ page: list.page + 1 })}
                    >
                      Next page
                    </button>
                  </nav>
                )}
              </>
            )
          )}
        </section>
      )}
      {panel && (
        <RegistryDrawer
          dialog={dialog}
          busy={action.busy}
          title={
            panel.mode === 'add'
              ? `Add ${labels[panel.kind].toLowerCase()}`
              : panel.mode === 'edit'
                ? `Edit ${labels[panel.row.kind].toLowerCase()}`
                : panel.mode === 'history'
                  ? 'Record history'
                  : panel.row.kind === 'Student'
                    ? 'Student details'
                    : 'Record details'
          }
          onClose={() => setPanel(null)}
        >
          {panel.mode === 'view' && (
            <RegistryStudentDetails
              row={panel.row}
              sections={catalog.GradeSection ?? []}
              canViewAttendance={canViewAttendance}
              canCheckFeeStatus={canCheckFeeStatus}
              openGuardians={
                guardian
                  ? () => {
                      setGuardianStudent(panel.row.id);
                      setProtectedStudent('');
                      dialog.current?.close();
                      filter({ view: 'guardians' });
                    }
                  : undefined
              }
            />
          )}
          {panel.mode === 'history' && manage && <RegistryRecordHistory row={panel.row} />}
          {editorKind &&
            manage &&
            (choicesLoading || accountRead.loading ? (
              <p role="status">Loading record choices…</p>
            ) : choicesError || accountRead.error ? (
              <div className="registry-state">
                <Feedback error={choicesError || accountRead.error} message="" />
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    reloadChoices();
                    accountRead.reload();
                  }}
                >
                  Retry choices
                </button>
              </div>
            ) : (
              <>
                {edit && (
                  <p className="registry-editor-reference">
                    <strong>{edit.name}</strong> · {edit.code}
                  </p>
                )}
                <Feedback error={action.error} message="" />
                <form
                  {...safeForm}
                  key={`${editorKind}-${edit?.id ?? 'new'}`}
                  onSubmit={submitRecord}
                >
                  <Field
                    name="code"
                    label="Institutional identifier (DEMO-)"
                    defaultValue={edit?.code ?? ''}
                    required
                    readOnly={!!edit}
                    maxLength={37}
                  />
                  <Field
                    name="name"
                    label="Display name (Synthetic …)"
                    defaultValue={edit?.name ?? ''}
                    required
                    maxLength={100}
                  />
                  {(refFields[editorKind] ?? []).map(([field, label, k]) => (
                    <div key={field}>{choices(field, label, k, String(edit?.[field] ?? ''))}</div>
                  ))}
                  {['AcademicYear', 'Term', 'ClassSubjectOffering'].includes(editorKind) && (
                    <>
                      <Field
                        name="start"
                        label="Start date (inclusive)"
                        type="date"
                        defaultValue={String(edit?.start ?? '')}
                        required
                      />
                      <Field
                        name="end"
                        label="End date (exclusive)"
                        type="date"
                        defaultValue={String(edit?.end ?? '')}
                        required
                      />
                    </>
                  )}
                  {editorKind === 'AcademicYear' && (
                    <Field name="state" label="Academic year state">
                      <select name="state" defaultValue={String(edit?.state ?? 'Draft')}>
                        {['Draft', 'Active', 'Closed'].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </Field>
                  )}
                  {['Student', 'Teacher', 'Staff'].includes(editorKind) && (
                    <Field name="userId" label="Linked ERP account">
                      <select
                        name="userId"
                        defaultValue={String(edit?.userId ?? '')}
                        required={editorKind === 'Teacher'}
                      >
                        <option value="">No linked account</option>
                        {typeof edit?.userId === 'string' &&
                          !accounts.some((a) => a.id === edit.userId) && (
                            <option value={edit.userId}>Current linked account</option>
                          )}
                        {accounts
                          .filter((a) => a.roles.includes(editorKind))
                          .map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name} · {a.id.slice(0, 8)}
                            </option>
                          ))}
                      </select>
                    </Field>
                  )}
                  {editorKind === 'Teacher' && (
                    <>
                      <fieldset>
                        <legend>Explicit subject eligibility</legend>
                        {(catalog.Subject ?? []).map((s) => (
                          <label className="check" key={s.id}>
                            <input
                              type="checkbox"
                              name="eligibleSubjectIds"
                              value={s.id}
                              defaultChecked={
                                Array.isArray(edit?.eligibleSubjectIds) &&
                                edit.eligibleSubjectIds.includes(s.id)
                              }
                            />
                            {s.name}
                          </label>
                        ))}
                      </fieldset>
                      <label className="check">
                        <input
                          name="eligibilityVerified"
                          type="checkbox"
                          defaultChecked={edit?.eligibilityVerified === true}
                        />
                        I verified this eligibility requirement
                      </label>
                    </>
                  )}
                  {editorKind === 'Staff' && (
                    <Field
                      name="jobTitle"
                      label="Job title"
                      defaultValue={String(edit?.jobTitle ?? '')}
                      required
                      maxLength={80}
                    />
                  )}
                  {edit && (
                    <Field name="active" label="Active or archived">
                      <select name="active" defaultValue={String(edit.active)}>
                        <option value="true">Active</option>
                        <option value="false">Archived</option>
                      </select>
                    </Field>
                  )}
                  <Field name="reason" label="Reason for this change" required maxLength={300} />
                  <div className="registry-form-actions">
                    <Save busy={action.busy} confirm={edit ? 'record changes' : undefined}>
                      {edit ? 'Save record' : 'Create record'}
                    </Save>
                    <button
                      type="button"
                      className="secondary"
                      disabled={action.busy}
                      onClick={() => dialog.current?.close()}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </>
            ))}
        </RegistryDrawer>
      )}
      {manage && view === 'enrollment' && (
        <section className="registry-card">
          <h2>Enrollment and transfers</h2>
          <p>Review membership dates or record a change. End dates are exclusive.</p>
          <details className="registry-operation">
            <summary>Enroll a student</summary>
            <form
              aria-label="Enroll a student"
              {...safeForm}
              onSubmit={async (e) => {
                e.preventDefault();
                const v = values(e.currentTarget);
                const result = await action.run('enrollments', v);
                if (result) {
                  setStudent(String(v.studentId));
                  membership.reload();
                }
              }}
            >
              {choices('studentId', 'Student', 'Student')}
              {choices('sectionId', 'Section', 'GradeSection')}
              <Field name="start" label="Enrollment start (inclusive)" type="date" required />
              <Field name="end" label="Enrollment end (exclusive)" type="date" required />
              <Field name="reason" label="Enrollment reason" required />
              <Save
                busy={action.busy || choicesLoading || !!choicesError}
                confirm="student enrollment"
              >
                Enroll student
              </Save>
            </form>
          </details>
          <Field name="history-student" label="View student membership history">
            <select value={student} onChange={(e) => setStudent(e.currentTarget.value)}>
              <option value="">Choose student</option>
              {(catalog.Student ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>
          </Field>
          {membership.loading && <p role="status">Loading enrollment history…</p>}
          <Feedback error={student ? membership.error : ''} message="" />
          {student && !membership.loading && !membership.error && !history.length && (
            <p>No enrollment records for this student.</p>
          )}
          {student &&
            history.map((h) => (
              <article key={h._id} className="record-block">
                <p>
                  {catalog.GradeSection?.find((s) => s.id === h.sectionId)?.name ??
                    'Historical section'}{' '}
                  · {h.start} to {h.end} (exclusive) · {h.state}
                </p>
                {h.state === 'Active' && (
                  <details className="registry-operation">
                    <summary>Change membership</summary>
                    <form
                      aria-label="Change student membership"
                      {...safeForm}
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const v = values(e.currentTarget);
                        const result = await action.run(
                          `enrollments/${h._id}`,
                          {
                            state: v.state,
                            date: v.date,
                            ...(v.sectionId ? { sectionId: v.sectionId } : {}),
                            expectedVersion: h.version,
                            reason: v.reason,
                          },
                          'PATCH',
                        );
                        if (result) membership.reload();
                      }}
                    >
                      <Field name="state" label="Membership transition">
                        <select name="state">
                          <option>Transferred</option>
                          <option>Withdrawn</option>
                          <option>Completed</option>
                        </select>
                      </Field>
                      <Field name="date" label="Effective transition date" type="date" required />
                      {choices('sectionId', 'Transfer destination', 'GradeSection', '', false)}
                      <Field name="reason" label="Transition reason" required />
                      <Save
                        busy={action.busy || choicesLoading || !!choicesError}
                        confirm="membership change"
                      >
                        Apply transition
                      </Save>
                    </form>
                  </details>
                )}
              </article>
            ))}
        </section>
      )}
      {rosterAllowed && view === 'classes' && (
        <section className="registry-card">
          <h2>Class roster</h2>
          <p>Choose a section, subject and date to see enrolled students.</p>
          {!manage && allocations.loading && <p role="status">Loading assigned sections…</p>}
          {!manage && <Feedback error={allocations.error} message="" />}
          <form
            {...safeForm}
            className="registry-task-form"
            aria-label="Load class roster"
            onChange={() => setRosterQuery('')}
            onSubmit={(e) => {
              e.preventDefault();
              const query = new URLSearchParams(
                values(e.currentTarget) as Record<string, string>,
              ).toString();
              if (query === rosterQuery) roster.reload();
              else setRosterQuery(query);
            }}
          >
            {manage ? (
              <>
                {choices('sectionId', 'Roster section', 'GradeSection')}
                {choices('subjectId', 'Roster subject', 'Subject')}
              </>
            ) : (
              <>
                <Field name="sectionId" label="Allocated section">
                  <select
                    name="sectionId"
                    required
                    value={rosterSection}
                    onChange={(e) => setRosterSection(e.currentTarget.value)}
                  >
                    <option value="">Choose section</option>
                    {sections.map((a) => (
                      <option key={a.sectionId} value={a.sectionId}>
                        {a.sectionName}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field name="subjectId" label="Allocated subject">
                  <select name="subjectId" key={rosterSection} required>
                    <option value="">Choose subject</option>
                    {subjects.map((a) => (
                      <option key={a.subjectId} value={a.subjectId}>
                        {a.subjectName}
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            )}
            <Field name="date" label="Roster date (Asia/Karachi)" type="date" required />
            <Save
              busy={
                roster.loading ||
                choicesLoading ||
                !!choicesError ||
                (!manage && allocations.loading)
              }
            >
              Load roster
            </Save>
          </form>
          {roster.loading && <p role="status">Loading roster…</p>}
          <Feedback error={rosterQuery ? roster.error : ''} message="" />
          {members && (
            <div className="registry-roster-results">
              {!members.length && (
                <p role="status">No enrolled students for the selected roster.</p>
              )}
              <table>
                <caption>Dated roster · {members.length} students</caption>
                <thead>
                  <tr>
                    <th>Identifier</th>
                    <th>Name</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td>{m.code}</td>
                      <td>{m.name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
      {manage && view === 'classes' && (
        <details className="registry-card registry-operation">
          <summary>Allocate a teacher</summary>
          <p>
            One teacher per offering during an interval is the labelled local constraint. Explicit
            verified subject eligibility is required.
          </p>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              if (await action.run('allocations', values(e.currentTarget))) allocations.reload();
            }}
          >
            {choices('teacherId', 'Teacher', 'Teacher')}
            {choices('offeringId', 'Subject offering', 'ClassSubjectOffering')}
            <Field name="start" label="Allocation start" type="date" required />
            <Field name="end" label="Allocation end (exclusive)" type="date" required />
            <Field name="reason" label="Allocation reason" required />
            <Save
              busy={action.busy || choicesLoading || !!choicesError}
              confirm="teaching allocation"
            >
              Allocate teacher
            </Save>
          </form>
        </details>
      )}
      {rosterAllowed && view === 'classes' && (
        <details className="registry-card registry-operation">
          <summary>Teaching allocation history</summary>
          {allocations.loading ? (
            <p role="status">Loading teaching allocations…</p>
          ) : allocations.error ? (
            <Feedback error={allocations.error} message="" />
          ) : allocated.length ? (
            allocated.map((a) => (
              <article className="record-block" key={a._id}>
                <p>
                  {a.teacherName} · {a.sectionName} · {a.subjectName} · {a.validFrom} to{' '}
                  {a.validUntil} (exclusive) · {a.revoked ? 'Revoked' : 'Allocated'}
                </p>
                {manage && !a.revoked && (
                  <details className="registry-operation">
                    <summary>Revoke allocation</summary>
                    <form
                      {...safeForm}
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (
                          await action.run(
                            `allocations/${a._id}`,
                            { reason: values(e.currentTarget).reason, expectedVersion: a.version },
                            'PATCH',
                          )
                        )
                          allocations.reload();
                      }}
                    >
                      <Field name="reason" label="Allocation revocation reason" required />
                      <Save busy={action.busy} confirm="allocation revocation">
                        Revoke allocation
                      </Save>
                    </form>
                  </details>
                )}
              </article>
            ))
          ) : (
            <p>No authorized teaching allocations.</p>
          )}
        </details>
      )}
      {guardian && view === 'guardians' && (
        <section className="registry-card">
          <h2>Guardian contact and consent</h2>
          <p>Contact details are protected. Record consent for the authorized purposes below.</p>
          <form
            aria-label="Read protected guardian contacts"
            className="registry-task-form"
            {...safeForm}
            onSubmit={(e) => {
              e.preventDefault();
              const next = String(values(e.currentTarget).studentId);
              if (next === protectedStudent) contactRead.reload();
              else setProtectedStudent(next);
            }}
          >
            <Field name="studentId" label="Read guardian contacts for">
              <select
                name="studentId"
                required
                value={guardianStudent}
                onChange={(e) => {
                  setGuardianStudent(e.currentTarget.value);
                  setProtectedStudent('');
                }}
              >
                <option value="">Choose student</option>
                {guardianStudent && !catalog.Student?.some((s) => s.id === guardianStudent) && (
                  <option value={guardianStudent}>Selected student</option>
                )}
                {(catalog.Student ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} · {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Save busy={contactRead.loading || (choicesLoading && !guardianStudent)}>
              Read protected contacts
            </Save>
          </form>
          {contactRead.loading && <p role="status">Loading protected contacts…</p>}
          <Feedback error={protectedStudent ? contactRead.error : ''} message="" />
          {protectedStudent && contactRead.data && !contactRead.loading && !contacts.length && (
            <p>No guardian contacts for this student.</p>
          )}
          <details className="registry-operation">
            <summary>Add a guardian</summary>
            <form
              aria-label="Add guardian and consent"
              {...safeForm}
              onSubmit={async (e) => {
                e.preventDefault();
                const v = values(e.currentTarget);
                const result = await action.run('guardians', {
                  ...v,
                  consentScopes: new FormData(e.currentTarget).getAll('consentScopes'),
                });
                if (result && protectedStudent === v.studentId) contactRead.reload();
              }}
            >
              {choices('studentId', 'Guardian student', 'Student', guardianStudent)}
              <Field name="name" label="Guardian name (Synthetic …)" required />
              <Field name="contact" label="Synthetic contact (.test or DEMO-CONTACT-)" required />
              <Field name="consentStatus" label="Consent status">
                <select name="consentStatus">
                  {['Unknown', 'Pending', 'Granted', 'Refused', 'Withdrawn'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
              <fieldset>
                <legend>Consent scopes</legend>
                {['Emergency', 'AcademicUpdates'].map((s) => (
                  <label key={s} className="check">
                    <input type="checkbox" name="consentScopes" value={s} />
                    {consentLabel(s)}
                  </label>
                ))}
              </fieldset>
              <Field name="reason" label="Consent record reason" required />
              <Save
                busy={action.busy || choicesLoading || !!choicesError}
                confirm="guardian record"
              >
                Store guardian record
              </Save>
            </form>
          </details>
          {protectedStudent &&
            contacts.map((c) => (
              <article key={`${c.id}-${c.version}`} className="record-block registry-contact">
                <div className="registry-section-heading">
                  <h3>{c.name}</h3>
                  <span
                    className={`registry-status${c.consentStatus === 'Granted' ? ' is-active' : ''}`}
                  >
                    {c.consentStatus}
                  </span>
                </div>
                <p>{c.contact}</p>
                <p>
                  {c.consentScopes.length
                    ? c.consentScopes.map(consentLabel).join(' · ')
                    : 'No consent scopes recorded.'}
                </p>
                <details className="registry-operation">
                  <summary>Edit contact and consent</summary>
                  <form
                    aria-label="Edit guardian contact and consent"
                    {...safeForm}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      if (
                        await action.run(
                          `guardians/${c.id}`,
                          {
                            studentId: c.studentId,
                            name: f.get('name'),
                            contact: f.get('contact'),
                            consentStatus: f.get('consentStatus'),
                            consentScopes: f.getAll('consentScopes'),
                            reason: f.get('reason'),
                            expectedVersion: c.version,
                          },
                          'PATCH',
                        )
                      )
                        contactRead.reload();
                    }}
                  >
                    <Field
                      name="name"
                      label="Correct guardian name"
                      defaultValue={c.name}
                      required
                    />
                    <Field
                      name="contact"
                      label="Correct synthetic contact"
                      defaultValue={c.contact}
                      required
                    />
                    <Field name="consentStatus" label="Update consent status">
                      <select name="consentStatus" defaultValue={c.consentStatus}>
                        {['Unknown', 'Pending', 'Granted', 'Refused', 'Withdrawn'].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </Field>
                    <fieldset>
                      <legend>Updated consent scopes</legend>
                      {['Emergency', 'AcademicUpdates'].map((s) => (
                        <label key={s} className="check">
                          <input
                            type="checkbox"
                            name="consentScopes"
                            value={s}
                            defaultChecked={c.consentScopes.includes(s)}
                          />
                          {consentLabel(s)}
                        </label>
                      ))}
                    </fieldset>
                    <Field name="reason" label="Contact correction reason" required />
                    <Save busy={action.busy} confirm="guardian consent change">
                      Update guardian consent
                    </Save>
                  </form>
                </details>
              </article>
            ))}
        </section>
      )}
      {manage && view === 'csv' && (
        <section className="registry-card">
          <h2>Student CSV preview</h2>
          <p>Validate records before upload. The preview verifies data without writing records.</p>
          <a className="button secondary" href="/api/registry/template" download>
            Download synthetic CSV template
          </a>
          <form
            {...safeForm}
            aria-label="Preview student CSV"
            onSubmit={async (e) => {
              e.preventDefault();
              const result = await action.run<Preview>(
                'preview',
                { csv: new FormData(e.currentTarget).get('csv') },
                'POST',
                'Preview complete. Zero records written.',
              );
              if (result) setPreview(result);
            }}
          >
            <Field name="csv" label="CSV content (code,name)">
              <textarea name="csv" rows={7} maxLength={12000} required />
            </Field>
            <Save busy={action.busy}>Validate preview only</Save>
          </form>
          {preview && (
            <>
              <p>
                {preview.accepted} accepted · {preview.rejected} rejected · {preview.created}{' '}
                created. {preview.rollback}
              </p>
              <div className="registry-roster-results">
                <table>
                  <caption>Row validation</caption>
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Identifier</th>
                      <th>Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((r) => (
                      <tr key={r.row}>
                        <td>{r.row}</td>
                        <td>{r.code}</td>
                        <td>{r.valid ? 'Valid preview' : r.error}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <BulkStudentIngestion csrf={csrf} />
        </section>
      )}
    </div>
  );
}
