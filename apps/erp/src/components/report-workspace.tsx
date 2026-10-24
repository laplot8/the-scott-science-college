'use client';
import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import type { reportView, reportCatalog, reportRoster } from '@/server/reports/service';
import type { reportAnalytics } from '@/server/reports/analytics';
import { useDomainView } from './use-domain-view';
import { StatusBadge } from './status-badge';
import { Field, Save, Feedback, safeForm, useDomainAction, domainApi } from './domain-forms';
type Catalog = Awaited<ReturnType<typeof reportCatalog>> | Awaited<ReturnType<typeof reportRoster>>;
const local = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso)) + ' PKT';
const nice = (key: string) => key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
function SourcePicker({
  label,
  path,
  value,
  onChange,
  enabled = true,
  required = false,
}: {
  label: string;
  path: string;
  value: string;
  onChange: (id: string) => void;
  enabled?: boolean;
  required?: boolean;
}) {
  const [search, setSearch] = useState(''),
    [term, setTerm] = useState(''),
    [page, setPage] = useState(1),
    [chosen, setChosen] = useState('');
  useEffect(() => {
    const t = setTimeout(() => {
      setTerm(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);
  const view = useDomainView<Catalog>(
    'reports',
    `${path}&search=${encodeURIComponent(term)}&page=${page}`,
    enabled,
  );
  return (
    <fieldset>
      <legend>{label}</legend>
      <Field name={`${label}-search`} label={`Search ${label} name, code or ID`}>
        <input value={search} onChange={(e) => setSearch(e.target.value)} disabled={!enabled} />
      </Field>
      {view.loading && <p role="status">Loading authorized {label}…</p>}
      {view.error && <p role="alert">{view.error}</p>}
      <label>
        {label}
        <select
          aria-label={label}
          required={required}
          disabled={!enabled || view.loading}
          value={value}
          onChange={(e) => {
            const id = e.target.value;
            setChosen(
              view.data?.rows.find((r) => r.id === id)?.name ?? 'Selected authorized record',
            );
            onChange(id);
          }}
        >
          <option value="">Choose {label.toLowerCase()}</option>
          {value && !view.data?.rows.some((r) => r.id === value) && (
            <option value={value}>{chosen || value}</option>
          )}
          {view.data?.rows.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} · {r.code}
            </option>
          ))}
        </select>
      </label>
      <div className="actions">
        <button
          type="button"
          disabled={page <= 1 || view.loading || !enabled}
          onClick={() => setPage((p) => p - 1)}
        >
          Previous {label.toLowerCase()} page
        </button>
        <button
          type="button"
          disabled={!view.data?.hasNext || view.loading || !enabled}
          onClick={() => setPage((p) => p + 1)}
        >
          Next {label.toLowerCase()} page
        </button>
      </div>
      <p>
        Page {page} · {view.data?.total ?? 'Not loaded'} authorized matches
      </p>
    </fieldset>
  );
}
function Metrics({ rows }: { rows: Record<string, string | number | null>[] }) {
  return rows.length ? (
    <div className="table-wrap">
      <table className="registry-table">
        <thead>
          <tr>
            {Object.keys(rows[0]).map((k) => (
              <th key={k}>{nice(k)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {Object.entries(r).map(([k, v]) => (
                <td key={k}>{v === null ? 'Not recorded' : String(v)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p>No recorded sources for the selected period.</p>
  );
}
export function ReportWorkspace({ csrf }: { csrf: string }) {
  const search = useSearchParams(),
    router = useRouter(),
    page = Number(search.get('page') ?? 1),
    focus = search.get('focus'),
    view = useDomainView<Awaited<ReturnType<typeof reportView>>>(
      'reports',
      `view?page=${page}${focus ? '&focus=' + encodeURIComponent(focus) : ''}`,
    ),
    action = useDomainAction('reports', csrf);
  const [from, setFrom] = useState(search.get('from') ?? ''),
    [to, setTo] = useState(search.get('to') ?? ''),
    [section, setSection] = useState(search.get('sectionId') ?? ''),
    [subject, setSubject] = useState(search.get('subjectId') ?? ''),
    [student, setStudent] = useState(''),
    [kind, setKind] = useState('StudentPTM'),
    [language, setLanguage] = useState('bilingual'),
    [releaseAck, setReleaseAck] = useState<Record<string, boolean>>({}),
    [downloadBusy, setDownloadBusy] = useState(''),
    [downloadError, setDownloadError] = useState(''),
    [analyticsQuery, setAnalyticsQuery] = useState('');
  const analytics = useDomainView<Awaited<ReturnType<typeof reportAnalytics>>>(
    'reports',
    `analytics?${analyticsQuery}`,
    !!analyticsQuery,
  );
  useEffect(() => {
    if (!view.data?.jobs.some((j) => ['Pending', 'Running'].includes(j.state))) return;
    const timer = setInterval(view.reload, 2000);
    return () => clearInterval(timer);
  }, [view.data, view.reload]);
  function navigate(p: number, id?: string) {
    const q = new URLSearchParams(search.toString());
    q.set('page', String(p));
    if (id) q.set('focus', id);
    else q.delete('focus');
    if (from) q.set('from', from);
    if (to) q.set('to', to);
    if (section) q.set('sectionId', section);
    else q.delete('sectionId');
    if (subject) q.set('subjectId', subject);
    else q.delete('subjectId');
    router.push(`/reports?${q}`, { scroll: false });
  }
  async function request() {
    const result = await action.run<{ id: string }>(
      'request',
      {
        kind,
        sectionId: section,
        from,
        to,
        language,
        ...(subject ? { subjectId: subject } : {}),
        ...(kind === 'StudentPTM' ? { studentId: student } : {}),
      },
      'POST',
      'Private immutable report job requested. Generation runs in the local worker.',
    );
    if (result) {
      navigate(1, result.id);
      view.reload();
    }
  }
  async function download(id: string, outputKind: string) {
    setDownloadBusy(id);
    setDownloadError('');
    try {
      const grant = await domainApi<{ token: string }>(
          'reports',
          'download-grant',
          { artifactId: id },
          csrf,
        ),
        response = await fetch(`/api/reports/download/${id}`, {
          credentials: 'same-origin',
          headers: { 'X-Report-Download': grant.token },
          signal: AbortSignal.timeout(20000),
        });
      if (!response.ok) {
        const body = (await response.json()) as { error?: { message: string } };
        throw Error(body.error?.message ?? 'Private download failed.');
      }
      const blob = await response.blob(),
        url = URL.createObjectURL(blob),
        anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `report-${id}.${outputKind === 'ZIP' ? 'zip' : 'pdf'}`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      setDownloadError((e as Error).message);
    } finally {
      setDownloadBusy('');
    }
  }
  const rosterReady = !!section && !!from && !!to && (!!subject || !!view.data?.fullClassAllowed);
  return (
    <>
      <p>
        Private synthetic local reporting. Institutional report/delegation/retention policies are
        not approved. Published source marks and recorded states are preserved; missing data is
        labelled Not recorded. Teacher reports default to an assigned section and subject. Students
        receive only separately released own individual PDFs.
      </p>
      {view.loading && <p role="status">Loading authorized report jobs…</p>}
      <Feedback error={action.error || view.error || downloadError} message={action.message} />
      <button onClick={view.reload} disabled={action.busy}>
        Refresh report jobs
      </button>
      {view.data && (
        <p>
          {view.data.classScope}. Synthetic generated artifacts expire after{' '}
          {view.data.policy.artifactMinutes} minutes; source records and audit history are retained.
        </p>
      )}
      {view.data?.canGenerate && (
        <section>
          <h2>Request a real report job</h2>
          <form
            {...safeForm}
            onSubmit={(e) => {
              e.preventDefault();
              void request();
            }}
          >
            <div className="learning-filters">
              <Field name="from" label="Report from local date">
                <input
                  type="date"
                  required
                  value={from}
                  onChange={(e) => {
                    setFrom(e.target.value);
                    setStudent('');
                  }}
                />
              </Field>
              <Field name="to" label="Report through local date (inclusive)">
                <input
                  type="date"
                  required
                  value={to}
                  onChange={(e) => {
                    setTo(e.target.value);
                    setStudent('');
                  }}
                />
              </Field>
            </div>
            <SourcePicker
              label="Section"
              path="catalog?kind=GradeSection"
              value={section}
              onChange={(id) => {
                setSection(id);
                setStudent('');
              }}
              required
            />
            <SourcePicker
              label="Subject"
              path="catalog?kind=Subject"
              value={subject}
              onChange={(id) => {
                setSubject(id);
                setStudent('');
              }}
              required={!view.data.fullClassAllowed}
            />
            {view.data.fullClassAllowed && (
              <p>Leave subject unselected only for your explicitly granted full-class scope.</p>
            )}
            <Field name="kind" label="Report format">
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="StudentPTM">Individual Student PTM PDF</option>
                <option value="ClassSummary">Class summary PDF and individual PDFs</option>
                <option value="CombinedPDF">Consolidated class PDF and individual PDFs</option>
                <option value="ZIP">ZIP bundle of individual PDFs</option>
              </select>
            </Field>
            {kind === 'StudentPTM' && (
              <SourcePicker
                label="Student"
                path={`roster?sectionId=${encodeURIComponent(section)}${subject ? '&subjectId=' + encodeURIComponent(subject) : ''}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`}
                value={student}
                onChange={setStudent}
                enabled={rosterReady}
                required
              />
            )}
            <Field name="language" label="Report labels">
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                <option value="bilingual">English and Urdu labels</option>
                <option value="en">English labels</option>
              </select>
            </Field>
            <Save busy={action.busy || !rosterReady || (kind === 'StudentPTM' && !student)}>
              Request private report generation
            </Save>
          </form>
          <p>
            Each class job includes one individual PDF per eligible student, bounded to{' '}
            {view.data.policy.maxStudents} locally. Only the requested authorized subject scope
            enters the snapshot. Source changes after this request do not rewrite its report.
          </p>
        </section>
      )}
      {!!view.data?.ownReports.length && (
        <section>
          <h2>My released individual reports</h2>
          {view.data.ownReports.map((a) => (
            <article key={a.id} className="learning-item">
              <h3>
                Own PTM report · {a.from} to {a.to}
              </h3>
              <p>
                Expires {local(a.expiresAt)} · {a.bytes.toLocaleString()} bytes
              </p>
              <button disabled={!!downloadBusy} onClick={() => void download(a.id, a.kind)}>
                Download my approved PDF
              </button>
            </article>
          ))}
        </section>
      )}
      {!view.loading && !view.data?.canGenerate && !view.data?.ownReports.length && (
        <p>
          No released own student report is currently recorded. Class bundles and peer reports are
          unavailable.
        </p>
      )}
      <section>
        <h2>Authorized report jobs</h2>
        {!view.data?.jobs.length && !view.loading && <p>No authorized report jobs on this page.</p>}
        {view.data?.jobs.map((j) => (
          <article className="learning-item" key={j.id} aria-label={`Report job ${j.id}`}>
            <h3>
              {j.kind} · {j.section}
            </h3>
            <p>
              {j.subject} · {j.from} through {j.to} · <StatusBadge value={j.state} />
              {j.failures.length ? ' with recorded failures' : ''}
            </p>
            <p>
              {j.progress} / {j.total} students attempted · attempt {j.attempt} / 3. Artifacts
              become available only after the validated job commit.
            </p>
            {j.total > 0 && (
              <progress
                value={j.progress}
                max={j.total}
                aria-label={`Report job ${j.id} progress`}
              />
            )}
            <p>
              Created {local(j.createdAt)} · expires {local(j.expiresAt)}
            </p>
            {j.failures.length > 0 && (
              <ul>
                {j.failures.map((f, i) => (
                  <li key={i}>
                    {f.studentId ? `Student source ${f.studentId}: ` : ''}
                    {f.code}
                  </li>
                ))}
              </ul>
            )}
            {j.state !== 'Expired' &&
              j.artifacts.map((a) => (
                <p key={a.id}>
                  <button disabled={!!downloadBusy} onClick={() => void download(a.id, a.kind)}>
                    Download {a.kind}
                    {a.studentId ? ` · ${a.studentId}` : ''}
                  </button>{' '}
                  · {a.bytes.toLocaleString()} bytes
                </p>
              ))}
            {j.canRetry && (
              <button
                disabled={action.busy}
                onClick={async () => {
                  if (
                    await action.run(
                      `retry/${j.id}`,
                      { version: j.version },
                      'POST',
                      'Retry queued against the same immutable source snapshot.',
                    )
                  )
                    view.reload();
                }}
              >
                Retry failed report job
              </button>
            )}
            {j.canRelease && (
              <>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={!!releaseAck[j.id]}
                    onChange={(e) => setReleaseAck((a) => ({ ...a, [j.id]: e.target.checked }))}
                  />{' '}
                  I independently reviewed these generated reports and confirm own-student release.
                </label>
                <button
                  disabled={!releaseAck[j.id] || action.busy}
                  onClick={async () => {
                    if (
                      await action.run(
                        `release/${j.id}`,
                        { version: j.version, confirm: true },
                        'POST',
                        'Synthetic reports released for protected own-student downloads.',
                      )
                    )
                      view.reload();
                  }}
                >
                  Release own-student PDFs
                </button>
              </>
            )}
            {j.released && (
              <p>Separately released; Student access remains limited to own individual PDF.</p>
            )}
            <details>
              <summary>Source version and job reference</summary>
              <p>
                Job {j.id} · immutable snapshot {j.snapshotHash}
              </p>
            </details>
          </article>
        ))}
        <div className="actions">
          <button disabled={page <= 1} onClick={() => navigate(page - 1)}>
            Previous report page
          </button>
          <button disabled={!view.data?.hasNext} onClick={() => navigate(page + 1)}>
            Next report page
          </button>
        </div>
      </section>
      {view.data?.canAnalytics && (
        <section>
          <h2>Principal operational analytics</h2>
          <form
            {...safeForm}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              setAnalyticsQuery(
                new URLSearchParams({
                  from: String(f.get('from')),
                  to: String(f.get('to')),
                  ...(section ? { sectionId: section } : {}),
                }).toString(),
              );
            }}
          >
            <div className="learning-filters">
              <Field
                name="from"
                label="Analytics from local date"
                type="date"
                defaultValue={from}
                required
              />
              <Field
                name="to"
                label="Analytics through local date"
                type="date"
                defaultValue={to}
                required
              />
            </div>
            <Save busy={analytics.loading}>Load authorized analytics</Save>
          </form>
          {analytics.loading && <p role="status">Calculating source-backed metrics…</p>}
          {analytics.error && <p role="alert">{analytics.error}</p>}
          {analytics.data && (
            <>
              <p>
                Actual source period {analytics.data.from} through {analytics.data.to}.{' '}
                {analytics.data.basis.attendance}
              </p>
              {analytics.data.trends ? (
                <Metrics rows={analytics.data.trends} />
              ) : (
                <p>School attendance monitoring is not delegated.</p>
              )}
              <h3>Published academic performance</h3>
              <p>{analytics.data.basis.academic}</p>
              {analytics.data.performance ? (
                <Metrics rows={analytics.data.performance} />
              ) : (
                <p>School assessment monitoring is not delegated.</p>
              )}
              <h3>Financial cash and accrued positions</h3>
              <p>{analytics.data.basis.finance}</p>
              {analytics.data.finance ? (
                <dl>
                  {Object.entries(analytics.data.finance).map(([key, v]) => (
                    <div key={key}>
                      <dt>{nice(key)}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p>School financial summary permission is not delegated.</p>
              )}
            </>
          )}
        </section>
      )}
    </>
  );
}
