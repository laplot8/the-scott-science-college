'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { kinds, type Kind } from '@/server/registry/schema';
import { domainApi, useDomainAction, Feedback, Field, Save, safeForm } from './domain-forms';
type Row = {
  id: string;
  kind: Kind;
  code: string;
  name: string;
  active: boolean;
  version?: number;
  [key: string]: unknown;
};
type List = { rows: Row[]; page: number; limit: number; total: number };
type Member = { id: string; code: string; name: string; enrollmentId: string };
type EnrollmentRow = {
  _id: string;
  sectionId: string;
  start: string;
  end: string;
  state: string;
  version: number;
};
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
function values(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form));
}
export function RegistryWorkspace({
  csrf,
  manage,
  guardian,
  rosterAllowed,
}: {
  csrf: string;
  manage: boolean;
  guardian: boolean;
  rosterAllowed: boolean;
}) {
  const [kind, setKind] = useState<Kind>('Student'),
    [q, setQ] = useState(''),
    [page, setPage] = useState(1),
    [active, setActive] = useState('true'),
    [list, setList] = useState<List>({ rows: [], total: 0, page: 1, limit: 20 }),
    [loading, setLoading] = useState(true),
    [readError, setReadError] = useState('');
  const [catalog, setCatalog] = useState<Partial<Record<Kind, Row[]>>>({}),
    [accounts, setAccounts] = useState<AccountChoice[]>([]),
    [edit, setEdit] = useState<Row | null>(null),
    [revision, setRevision] = useState<unknown[] | null>(null),
    [members, setMembers] = useState<Member[] | null>(null),
    [history, setHistory] = useState<EnrollmentRow[]>([]),
    [student, setStudent] = useState(''),
    [preview, setPreview] = useState<Preview | null>(null),
    [contacts, setContacts] = useState<
      {
        id: string;
        version: number;
        studentId: string;
        name: string;
        contact: string;
        consentStatus: string;
        consentScopes: string[];
      }[]
    >([]),
    [allocated, setAllocated] = useState<AllocationRow[]>([]);
  const action = useDomainAction('registry', csrf);
  const refresh = useCallback(async () => {
    setLoading(true);
    setReadError('');
    try {
      setList(
        await domainApi<List>(
          'registry',
          `records?${new URLSearchParams({ kind, q, page: String(page), active })}`,
        ),
      );
    } catch (e) {
      setReadError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [kind, q, page, active]);
  const loadCatalog = useCallback(async () => {
    if (!manage) return;
    try {
      const rows = await Promise.all(
        kinds.map(
          async (k) =>
            [k, (await domainApi<List>('registry', `records?kind=${k}&limit=50`)).rows] as const,
        ),
      );
      setCatalog(Object.fromEntries(rows));
      setAccounts(await domainApi<AccountChoice[]>('registry', 'account-choices'));
    } catch (e) {
      setReadError((e as Error).message);
    }
  }, [manage]);
  const loadAllocations = useCallback(async () => {
    try {
      setAllocated(await domainApi<AllocationRow[]>('registry', 'allocations'));
    } catch (e) {
      setReadError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    let current = true;
    domainApi<List>(
      'registry',
      `records?${new URLSearchParams({ kind, q, page: String(page), active })}`,
    )
      .then((result) => {
        if (current) {
          setList(result);
          setReadError('');
          setLoading(false);
        }
      })
      .catch((e) => {
        if (current) {
          setReadError((e as Error).message);
          setLoading(false);
        }
      });
    return () => {
      current = false;
    };
  }, [kind, q, page, active]);
  useEffect(() => {
    if (!manage) return;
    let current = true;
    Promise.all(
      kinds.map(
        async (k) =>
          [k, (await domainApi<List>('registry', `records?kind=${k}&limit=50`)).rows] as const,
      ),
    )
      .then((rows) => {
        if (current) setCatalog(Object.fromEntries(rows));
      })
      .catch((e) => {
        if (current) setReadError((e as Error).message);
      });
    domainApi<AccountChoice[]>('registry', 'account-choices')
      .then((rows) => {
        if (current) setAccounts(rows);
      })
      .catch((e) => {
        if (current) setReadError((e as Error).message);
      });
    return () => {
      current = false;
    };
  }, [manage]);
  useEffect(() => {
    let current = true;
    domainApi<AllocationRow[]>('registry', 'allocations')
      .then((rows) => {
        if (current) setAllocated(rows);
      })
      .catch((e) => {
        if (current) setReadError((e as Error).message);
      });
    return () => {
      current = false;
    };
  }, []);
  async function saved() {
    await refresh();
    await loadCatalog();
    await loadAllocations();
  }
  function choices(
    name: string,
    label: string,
    referenceKind: Kind,
    selected = '',
    required = true,
  ) {
    return (
      <Field name={name} label={label}>
        <select name={name} defaultValue={selected} required={required}>
          <option value="">Choose {label.toLowerCase()}</option>
          {(catalog[referenceKind] ?? []).map((r) => (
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
    const v = values(e.currentTarget);
    const data: Record<string, unknown> = {
      kind,
      code: v.code,
      name: v.name,
      source: 'SyntheticLocal',
    };
    for (const [field] of refFields[kind] ?? []) data[field] = v[field];
    if (['AcademicYear', 'Term', 'ClassSubjectOffering'].includes(kind)) {
      data.start = v.start;
      data.end = v.end;
    }
    if (kind === 'AcademicYear') data.state = v.state;
    if (['Student', 'Teacher', 'Staff'].includes(kind) && v.userId) data.userId = v.userId;
    if (kind === 'Teacher') {
      data.eligibleSubjectIds = new FormData(e.currentTarget).getAll('eligibleSubjectIds');
      data.eligibilityVerified = v.eligibilityVerified === 'on';
    }
    if (kind === 'Staff') data.jobTitle = v.jobTitle;
    const result = await action.run(
      edit ? `records/${edit.id}` : 'records',
      edit
        ? { data, active: v.active === 'true', expectedVersion: edit.version, reason: v.reason }
        : { data, reason: v.reason },
      edit ? 'PATCH' : 'POST',
    );
    if (result) {
      setEdit(null);
      await saved();
    }
  }
  async function studentHistory(id: string) {
    setStudent(id);
    try {
      setHistory(await domainApi<EnrollmentRow[]>('registry', `history/${id}`));
    } catch (e) {
      action.setError((e as Error).message);
    }
  }
  return (
    <>
      <Feedback error={action.error || readError} message={action.message} />
      <section aria-labelledby="records-title">
        <h2 id="records-title">{manage ? 'Registry records' : 'My registry profile'}</h2>
        <form
          {...safeForm}
          onSubmit={(e) => {
            e.preventDefault();
            const v = values(e.currentTarget);
            setQ(String(v.search ?? ''));
            setPage(1);
          }}
          className="filter-form"
        >
          <Field name="kind" label="Record type">
            <select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as Kind);
                setPage(1);
                setEdit(null);
              }}
            >
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {labels[k]}
                </option>
              ))}
            </select>
          </Field>
          <Field name="search" label="Search name or identifier" maxLength={80} />
          <Field name="active" label="Record status">
            <select
              value={active}
              onChange={(e) => {
                setActive(e.target.value);
                setPage(1);
              }}
            >
              <option value="true">Active</option>
              <option value="false">Archived</option>
              <option value="all">All</option>
            </select>
          </Field>
          <Save busy={loading}>Search</Save>
        </form>
        {loading ? (
          <p role="status">Loading authorized records…</p>
        ) : (
          <>
            <p>
              {list.total} matching records. Page {page}.
            </p>
            {list.rows.length ? (
              <div
                className="table-wrap"
                role="region"
                aria-label="Registry table; scroll horizontally for actions"
                tabIndex={0}
              >
                <table className="registry-table">
                  <caption>{labels[kind]} records</caption>
                  <thead>
                    <tr>
                      <th>Identifier</th>
                      <th>Name</th>
                      <th>Status</th>
                      {manage && <th>Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {list.rows.map((r) => (
                      <tr key={r.id}>
                        <td>{r.code}</td>
                        <td>{r.name}</td>
                        <td>{r.active ? 'Active' : 'Archived'}</td>
                        {manage && (
                          <td>
                            <button
                              type="button"
                              onClick={() => {
                                setEdit(r);
                                setRevision(null);
                              }}
                            >
                              Edit {r.code}
                            </button>{' '}
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  setRevision(
                                    await domainApi<unknown[]>('registry', `revisions/${r.id}`),
                                  );
                                } catch (e) {
                                  action.setError((e as Error).message);
                                }
                              }}
                            >
                              History {r.code}
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No authorized records match. No data has been invented.</p>
            )}
            <div className="actions">
              <button disabled={page === 1 || loading} onClick={() => setPage((p) => p - 1)}>
                Previous page
              </button>
              <button
                disabled={page * list.limit >= list.total || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next page
              </button>
            </div>
          </>
        )}
        {revision && (
          <details open>
            <summary>Protected before/after history</summary>
            <pre className="history-json">{JSON.stringify(revision, null, 2)}</pre>
          </details>
        )}
      </section>
      {manage && (
        <section aria-labelledby="editor-title">
          <h2 id="editor-title">
            {edit ? `Edit ${edit.code}` : `Create ${labels[kind].toLowerCase()}`}
          </h2>
          <p>
            Local synthetic records only. Relationships and institutional identifiers are preserved;
            archive with a reason rather than delete.
          </p>
          <form {...safeForm} key={`${kind}-${edit?.id ?? 'new'}`} onSubmit={submitRecord}>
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
            {(refFields[kind] ?? []).map(([field, label, k]) => (
              <div key={field}>{choices(field, label, k, String(edit?.[field] ?? ''))}</div>
            ))}
            {['AcademicYear', 'Term', 'ClassSubjectOffering'].includes(kind) && (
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
            {kind === 'AcademicYear' && (
              <Field name="state" label="Academic year state">
                <select name="state" defaultValue={String(edit?.state ?? 'Draft')}>
                  {['Draft', 'Active', 'Closed'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
            )}
            {['Student', 'Teacher', 'Staff'].includes(kind) && (
              <Field name="userId" label="Linked ERP account">
                <select
                  name="userId"
                  defaultValue={String(edit?.userId ?? '')}
                  required={kind === 'Teacher'}
                >
                  <option value="">No linked account</option>
                  {accounts
                    .filter((a) => a.roles.includes(kind))
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} · {a.id.slice(0, 8)}
                      </option>
                    ))}
                </select>
              </Field>
            )}
            {kind === 'Teacher' && (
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
                  I verified this synthetic eligibility assertion
                </label>
              </>
            )}
            {kind === 'Staff' && (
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
            <Save busy={action.busy}>{edit ? 'Save record' : 'Create record'}</Save>
            {edit && (
              <button type="button" onClick={() => setEdit(null)}>
                Cancel edit
              </button>
            )}
          </form>
        </section>
      )}
      {manage && (
        <section>
          <h2>Enrollment and transfers</h2>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              const v = values(e.currentTarget);
              const result = await action.run('enrollments', v);
              if (result) await studentHistory(String(v.studentId));
            }}
          >
            {choices('studentId', 'Student', 'Student')}
            {choices('sectionId', 'Section', 'GradeSection')}
            <Field name="start" label="Enrollment start (inclusive)" type="date" required />
            <Field name="end" label="Enrollment end (exclusive)" type="date" required />
            <Field name="reason" label="Enrollment reason" required />
            <Save busy={action.busy}>Enroll student</Save>
          </form>
          <Field name="history-student" label="View student membership history">
            <select value={student} onChange={(e) => void studentHistory(e.target.value)}>
              <option value="">Choose student</option>
              {(catalog.Student ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>
          </Field>
          {history.map((h) => (
            <article key={h._id} className="record-block">
              <p>
                {catalog.GradeSection?.find((s) => s.id === h.sectionId)?.name ??
                  'Historical section'}{' '}
                · {h.start} to {h.end} (exclusive) · {h.state}
              </p>
              {h.state === 'Active' && (
                <form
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
                    if (result) await studentHistory(student);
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
                  <Save busy={action.busy}>Apply transition</Save>
                </form>
              )}
            </article>
          ))}
        </section>
      )}
      {manage && (
        <section>
          <h2>Teaching allocations</h2>
          <p>
            One teacher per offering during an interval is the labelled local constraint. Explicit
            verified subject eligibility is required.
          </p>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              if (await action.run('allocations', values(e.currentTarget))) await loadAllocations();
            }}
          >
            {choices('teacherId', 'Teacher', 'Teacher')}
            {choices('offeringId', 'Subject offering', 'ClassSubjectOffering')}
            <Field name="start" label="Allocation start" type="date" required />
            <Field name="end" label="Allocation end (exclusive)" type="date" required />
            <Field name="reason" label="Allocation reason" required />
            <Save busy={action.busy}>Allocate teacher</Save>
          </form>
        </section>
      )}
      {rosterAllowed && (
        <section>
          <h2>Teaching allocation history</h2>
          {allocated.length ? (
            allocated.map((a) => (
              <article className="record-block" key={a._id}>
                <p>
                  {a.teacherName} · {a.sectionName} · {a.subjectName} · {a.validFrom} to{' '}
                  {a.validUntil} (exclusive) · {a.revoked ? 'Revoked' : 'Allocated'}
                </p>
                {manage && !a.revoked && (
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
                        await loadAllocations();
                    }}
                  >
                    <Field name="reason" label="Allocation revocation reason" required />
                    <Save busy={action.busy}>Revoke allocation</Save>
                  </form>
                )}
              </article>
            ))
          ) : (
            <p>No authorized teaching allocations.</p>
          )}
        </section>
      )}
      {rosterAllowed && (
        <section>
          <h2>Minimal class roster</h2>
          <p>Teacher access requires an effective allocation for this section and subject.</p>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              const v = values(e.currentTarget);
              try {
                const result = await domainApi<{ rows: Member[] }>(
                  'registry',
                  `roster?${new URLSearchParams(v as Record<string, string>)}`,
                );
                setMembers(result.rows);
              } catch (e) {
                setMembers(null);
                action.setError((e as Error).message);
              }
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
                  <select name="sectionId" required>
                    <option value="">Choose section</option>
                    {allocated
                      .filter((a) => !a.revoked)
                      .map((a) => (
                        <option key={a._id} value={a.sectionId}>
                          {a.sectionName}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field name="subjectId" label="Allocated subject">
                  <select name="subjectId" required>
                    <option value="">Choose subject</option>
                    {allocated
                      .filter((a) => !a.revoked)
                      .map((a) => (
                        <option key={a._id} value={a.subjectId}>
                          {a.subjectName}
                        </option>
                      ))}
                  </select>
                </Field>
              </>
            )}
            <Field name="date" label="Roster date (Asia/Karachi)" type="date" required />
            <Save busy={action.busy}>Load roster</Save>
          </form>
          {members && (
            <div className="table-wrap">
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
      {guardian && (
        <section>
          <h2>Guardian contact and consent</h2>
          <p>
            Contact details are encrypted separately. Consent does not enable sending; external
            messaging remains disabled.
          </p>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              const v = values(e.currentTarget);
              await action.run('guardians', {
                ...v,
                consentScopes: new FormData(e.currentTarget).getAll('consentScopes'),
              });
            }}
          >
            {choices('studentId', 'Guardian student', 'Student')}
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
                  {s}
                </label>
              ))}
            </fieldset>
            <Field name="reason" label="Consent record reason" required />
            <Save busy={action.busy}>Store guardian record</Save>
          </form>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                setContacts(
                  await domainApi('registry', `guardians/${values(e.currentTarget).studentId}`),
                );
              } catch (e) {
                action.setError((e as Error).message);
              }
            }}
          >
            {choices('studentId', 'Read guardian contacts for', 'Student')}
            <Save busy={action.busy}>Read protected contacts</Save>
          </form>
          {contacts.map((c) => (
            <article key={`${c.id}-${c.version}`} className="record-block">
              <p>
                {c.name} · {c.contact} · {c.consentStatus}
              </p>
              <form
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
                    setContacts(await domainApi('registry', `guardians/${c.studentId}`));
                }}
              >
                <Field name="name" label="Correct guardian name" defaultValue={c.name} required />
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
                      {s}
                    </label>
                  ))}
                </fieldset>
                <Field name="reason" label="Contact correction reason" required />
                <Save busy={action.busy}>Update guardian consent</Save>
              </form>
            </article>
          ))}
        </section>
      )}
      {manage && (
        <section>
          <h2>Student CSV preview</h2>
          <p>
            No import can be committed. Upload only synthetic examples; real institutional data
            requires separate approval.
          </p>
          <a href="/api/registry/template" download>
            Download synthetic CSV template
          </a>
          <form
            {...safeForm}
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
              <div className="table-wrap">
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
        </section>
      )}
    </>
  );
}
