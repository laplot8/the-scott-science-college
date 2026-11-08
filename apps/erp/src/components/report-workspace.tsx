'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import type { reportView } from '@/server/reports/service';
import type { reportAnalytics } from '@/server/reports/analytics';
import type { ReportRequest } from '@/server/reports/schema';
import { useDomainView } from './use-domain-view';
import { Feedback, Save, safeForm, useDomainAction, domainApi } from './domain-forms';
import { WorkspaceIcon } from './workspace-icon';
import { RegistryDrawer } from './registry-directory';
import { OfficeBadge, OfficeEmpty, OfficeTime, OfficeViews } from './office-presentation';
import { ReportDates, ReportRequestForm, ReportSourcePicker } from './report-request-form';

type View = Awaited<ReturnType<typeof reportView>>;
type Job = View['jobs'][number];
type Artifact = Job['artifacts'][number];
const templates = {
  StudentPTM: {
    title: 'Student PTM report',
    text: 'One student’s attendance, published results and learning progress for a parent meeting.',
    format: 'Individual PDF',
    icon: '/registry',
  },
  ClassSummary: {
    title: 'Class summary',
    text: 'A class-level academic summary with separate PDFs for eligible students.',
    format: 'Summary + individual PDFs',
    icon: '/assessments',
  },
  CombinedPDF: {
    title: 'Combined class report',
    text: 'A consolidated class document with separate individual student PDFs.',
    format: 'Combined + individual PDFs',
    icon: '/reports',
  },
  ZIP: {
    title: 'Student report bundle',
    text: 'A ZIP archive of individual reports for students in your selected scope.',
    format: 'ZIP archive',
    icon: '/learning',
  },
} satisfies Record<
  ReportRequest['kind'],
  { title: string; text: string; format: string; icon: string }
>;
const reportKinds = Object.keys(templates) as ReportRequest['kind'][];
const artifacts = {
  StudentPDF: 'Download student PDF',
  ClassSummary: 'Download class summary PDF',
  CombinedPDF: 'Download combined PDF',
  ZIP: 'Download ZIP',
};
const status = {
  Pending: 'Queued',
  Running: 'Processing',
  Completed: 'Completed',
  Failed: 'Failed',
  Expired: 'Expired',
};

function ReportJob({
  job,
  download,
  downloadBusy,
  action,
  reload,
}: {
  job: Job;
  download: (artifact: Artifact) => Promise<void>;
  downloadBusy: boolean;
  action: ReturnType<typeof useDomainAction>;
  reload: () => void;
}) {
  const [release, setRelease] = useState(false);
  const working = job.state === 'Pending' || job.state === 'Running';
  const partial = job.state === 'Completed' && job.failures.length > 0;
  const pdfUnavailable = job.failures.some(({ code }) => code === 'REPORT_GENERATION_UNAVAILABLE');
  const files = job.state === 'Completed' ? job.artifacts : [];
  return (
    <article
      className="office-record"
      id={`report-${job.id}`}
      tabIndex={-1}
      aria-label={`Report job ${job.id}`}
    >
      <div className="office-heading">
        <h3>{templates[job.kind].title}</h3>
        <OfficeBadge
          label={partial ? 'Partially completed' : status[job.state]}
          tone={
            job.state === 'Failed' || job.state === 'Expired'
              ? 'negative'
              : job.state === 'Completed' && !partial
                ? 'positive'
                : 'pending'
          }
        />
      </div>
      <p>
        {job.section} · {job.subject}
      </p>
      <p className="office-meta">
        {job.from} to {job.to}
      </p>
      {working && (
        <p>
          {job.state === 'Pending'
            ? 'Waiting for the reporting worker.'
            : `${job.progress} of ${job.total} student reports attempted.`}
        </p>
      )}
      {job.state === 'Running' && job.total > 0 && (
        <progress value={job.progress} max={job.total} aria-label="Report generation progress" />
      )}
      {job.state === 'Failed' && (
        <p className="office-warning">
          {pdfUnavailable
            ? 'The PDF service could not start. No file was generated.'
            : 'Report generation stopped before a file could be saved.'}
        </p>
      )}
      {job.state === 'Expired' && (
        <p>
          Files are no longer available. Use the report center to request a new copy if you have
          access.
        </p>
      )}
      {partial && (
        <p className="office-warning">
          Some reports could not be generated. Only the finished files are available.
        </p>
      )}
      {!!files.length && (
        <div className="office-actions">
          {files.map((file) => (
            <button
              key={file.id}
              type="button"
              className="secondary"
              disabled={downloadBusy}
              onClick={() => void download(file)}
            >
              {artifacts[file.kind]}
              {file.studentId ? ` · ${file.studentId}` : ''}
            </button>
          ))}
        </div>
      )}
      {job.canRetry && (
        <button
          type="button"
          className="secondary"
          disabled={action.busy}
          onClick={async () => {
            if (
              await action.run(
                `retry/${job.id}`,
                { version: job.version },
                'POST',
                'Retry queued with the original report scope.',
              )
            )
              reload();
          }}
        >
          Retry report
        </button>
      )}
      {job.canRelease && (
        <details>
          <summary>Review release to students</summary>
          <div className="office-detail">
            <label className="check">
              <input
                type="checkbox"
                checked={release}
                onChange={(e) => setRelease(e.target.checked)}
              />
              I independently reviewed these generated reports and confirm own-student release.
            </label>
            <button
              type="button"
              disabled={!release || action.busy}
              onClick={async () => {
                if (
                  await action.run(
                    `release/${job.id}`,
                    { version: job.version, confirm: true },
                    'POST',
                    'Individual reports released to the eligible students.',
                  )
                ) {
                  setRelease(false);
                  reload();
                }
              }}
            >
              Release own-student PDFs
            </button>
          </div>
        </details>
      )}
      {job.released && <p className="office-meta">Released to eligible students</p>}
      <details>
        <summary>Job details</summary>
        <div className="office-detail">
          <p>
            Requested <OfficeTime value={job.createdAt} /> · attempt {job.attempt}
          </p>
          <p>
            Files expire <OfficeTime value={job.expiresAt} />
          </p>
          {job.total > 0 && (
            <p>
              {job.progress} of {job.total} student reports attempted.
            </p>
          )}
          {!!job.failures.length && (
            <ul>
              {job.failures.map((f, i) => (
                <li key={i}>
                  {f.code}
                  {f.studentId ? ` · Student reference ${f.studentId}` : ''}
                </li>
              ))}
            </ul>
          )}
          <p>Job reference: {job.id}</p>
          <p>Source snapshot: {job.snapshotHash}</p>
        </div>
      </details>
    </article>
  );
}

function Metrics({
  rows,
  label,
}: {
  rows: Record<string, string | number | null>[];
  label: string;
}) {
  const heading = (key: string) =>
    key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
  const keys = Object.keys(rows[0] ?? {});
  return rows.length ? (
    <div className="table-wrap office-table-scroll" role="region" aria-label={label} tabIndex={0}>
      <table className="registry-table">
        <caption className="visually-hidden">{label}</caption>
        <thead>
          <tr>
            {keys.map((key) => (
              <th scope="col" key={key}>
                {heading(key)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {keys.map((key) => (
                <td key={key}>{row[key] ?? 'Not recorded'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <OfficeEmpty icon="/reports" title="No recorded data for these dates" />
  );
}

function AcademicAnalytics({
  catalog,
  initial,
}: {
  catalog: boolean;
  initial: { from: string; to: string; sectionId: string };
}) {
  const [from, setFrom] = useState(initial.from),
    [to, setTo] = useState(initial.to),
    [section, setSection] = useState({ id: initial.sectionId, label: '' }),
    [query, setQuery] = useState('');
  const view = useDomainView<Awaited<ReturnType<typeof reportAnalytics>>>(
    'reports',
    `analytics?${query}`,
    !!query,
  );
  const data = !view.loading ? view.data : null;
  return (
    <section className="office-panel" aria-labelledby="report-analytics-title">
      <h2 id="report-analytics-title">Academic analytics</h2>
      <p>Review recorded attendance and published assessment performance.</p>
      <form
        className="office-form"
        {...safeForm}
        onSubmit={(e) => {
          e.preventDefault();
          const next = new URLSearchParams({
            from,
            to,
            ...(section.id ? { sectionId: section.id } : {}),
          }).toString();
          if (next === query) view.reload();
          else setQuery(next);
        }}
      >
        <ReportDates from={from} to={to} setFrom={setFrom} setTo={setTo} prefix="Analytics" />
        {catalog && (
          <ReportSourcePicker
            label="Section"
            value={section}
            path="catalog?kind=GradeSection"
            onChange={setSection}
          />
        )}
        <Save busy={view.loading}>Load academic analytics</Save>
      </form>
      {view.loading && <p role="status">Loading academic analytics…</p>}
      <Feedback error={view.error} message="" />
      {data && (
        <div className="office-list">
          <p className="office-meta">
            Recorded period: {data.from} to {data.to}
          </p>
          {data.trends && (
            <section className="office-record">
              <h3>Attendance trends</h3>
              <p>{data.basis.attendance}</p>
              <Metrics rows={data.trends} label="Attendance trends" />
            </section>
          )}
          {data.performance && (
            <section className="office-record">
              <h3>Published academic performance</h3>
              <p>{data.basis.academic}</p>
              <Metrics rows={data.performance} label="Published academic performance" />
            </section>
          )}
        </div>
      )}
    </section>
  );
}

export function ReportWorkspace({ csrf, student = false }: { csrf: string; student?: boolean }) {
  const search = useSearchParams(),
    router = useRouter();
  const page = Number(search.get('page') ?? 1);
  const focus = search.get('focus');
  const view = useDomainView<View>(
    'reports',
    `view?page=${page}${focus ? '&focus=' + encodeURIComponent(focus) : ''}`,
  );
  const action = useDomainAction('reports', csrf);
  const [kind, setKind] = useState<ReportRequest['kind'] | null>(null);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const handledFocus = useRef('');
  const d = view.data;
  const initial = {
    from: search.get('from') ?? '',
    to: search.get('to') ?? '',
    sectionId: search.get('sectionId') ?? '',
    subjectId: search.get('subjectId') ?? '',
  };
  const areas = [
    ...(d?.canGenerate ? [{ id: 'center', label: 'Report center', icon: '/reports' }] : []),
    ...(!student || d?.canGenerate || d?.canReview || d?.jobs.length || focus
      ? [{ id: 'jobs', label: 'Report jobs', icon: '/attendance' }]
      : []),
    ...(student || d?.ownReports.length
      ? [{ id: 'released', label: 'My released reports', icon: '/reports' }]
      : []),
    ...(d?.canAnalytics
      ? [{ id: 'analytics', label: 'Academic analytics', icon: '/assessments' }]
      : []),
  ];
  const requestedView = focus ? 'jobs' : search.get('view');
  const current = areas.find(({ id }) => id === requestedView)?.id ?? areas[0]?.id;
  const hasActiveJobs = d?.jobs.some((job) => ['Pending', 'Running'].includes(job.state));
  useEffect(() => {
    if (current !== 'jobs' || !hasActiveJobs) return;
    const timer = setInterval(view.reload, 2000);
    return () => clearInterval(timer);
  }, [current, hasActiveJobs, view.reload]);
  useEffect(() => {
    if (!focus) {
      handledFocus.current = '';
      return;
    }
    if (view.loading || handledFocus.current === focus) return;
    const card = document.getElementById(`report-${focus}`);
    if (card) {
      handledFocus.current = focus;
      card.focus();
    }
  }, [focus, view.loading, d]);
  function route(id: string, next = 1, report?: { id: string; input: ReportRequest }) {
    const params = new URLSearchParams(search.toString());
    params.set('view', id);
    params.set('page', String(next));
    params.delete('focus');
    if (report) {
      const { id, input } = report;
      params.set('focus', id);
      params.set('from', input.from);
      params.set('to', input.to);
      params.set('sectionId', input.sectionId);
      if (input.subjectId) params.set('subjectId', input.subjectId);
      else params.delete('subjectId');
    }
    return `/reports?${params}`;
  }
  async function request(input: ReportRequest) {
    const result = await action.run<{ id: string }>(
      'request',
      input,
      'POST',
      'Report request queued.',
    );
    if (result) {
      dialog.current?.close();
      router.push(route('jobs', 1, { id: result.id, input }), { scroll: false });
      view.reload();
    }
  }
  async function download(file: Artifact) {
    setDownloadBusy(true);
    setDownloadError('');
    try {
      const grant = await domainApi<{ token: string }>(
        'reports',
        'download-grant',
        { artifactId: file.id },
        csrf,
      );
      const response = await fetch(`/api/reports/download/${file.id}`, {
        credentials: 'same-origin',
        headers: { 'X-Report-Download': grant.token },
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: { message: string } };
        throw Error(body.error?.message ?? 'Private download failed.');
      }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `report-${file.id}.${file.kind === 'ZIP' ? 'zip' : 'pdf'}`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : 'Private download failed.');
    } finally {
      setDownloadBusy(false);
    }
  }
  return (
    <div className="office-premium">
      {d && areas.length > 1 && (
        <OfficeViews
          label="Report views"
          views={areas}
          current={current ?? ''}
          href={(id) => route(id)}
        />
      )}
      {view.loading && !d && <p role="status">Loading reports…</p>}
      {!kind && (
        <Feedback error={view.error || action.error || downloadError} message={action.message} />
      )}
      {!d && view.error && (
        <section className="office-panel">
          <button type="button" className="secondary" onClick={view.reload}>
            Reload reports
          </button>
        </section>
      )}
      {d && current === 'center' && d.canGenerate && (
        <section className="office-panel" aria-labelledby="report-center-title">
          <div className="office-heading">
            <div>
              <p className="office-kicker">Academic reporting</p>
              <h2 id="report-center-title">Report center</h2>
            </div>
            <OfficeBadge label={d.fullClassAllowed ? 'Full-class access' : 'Assigned subjects'} />
          </div>
          <div className="office-grid">
            {reportKinds.map((key) => (
              <article key={key} className="office-card">
                <div className="office-actions">
                  <span className="office-icon">
                    <WorkspaceIcon href={templates[key].icon} />
                  </span>
                  <span className="office-meta">{templates[key].format}</span>
                </div>
                <h3>{templates[key].title}</h3>
                <p>{templates[key].text}</p>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    action.setError('');
                    setKind(key);
                  }}
                >
                  Set up {templates[key].title}
                </button>
              </article>
            ))}
          </div>
          {kind && (
            <RegistryDrawer
              dialog={dialog}
              title={templates[kind].title}
              busy={action.busy}
              onClose={() => setKind(null)}
            >
              <ReportRequestForm
                kind={kind}
                title={templates[kind].title}
                fullClass={d.fullClassAllowed}
                maxStudents={d.policy.maxStudents}
                initial={initial}
                busy={action.busy}
                error={action.error}
                request={request}
              />
            </RegistryDrawer>
          )}
        </section>
      )}
      {d && (current === 'jobs' || current === 'released') && (
        <section className="office-panel" aria-labelledby="report-list-title">
          <div className="office-heading">
            <h2 id="report-list-title">
              {current === 'released' ? 'My released individual reports' : 'Report jobs'}
            </h2>
            <button
              type="button"
              className="secondary"
              disabled={view.loading || action.busy}
              onClick={view.reload}
            >
              Refresh reports
            </button>
          </div>
          {view.loading && <p role="status">Updating reports…</p>}
          {current === 'jobs' ? (
            <div className="office-list">
              {d.jobs.length ? (
                d.jobs.map((job) => (
                  <ReportJob
                    key={job.id}
                    job={job}
                    action={action}
                    download={download}
                    downloadBusy={downloadBusy}
                    reload={view.reload}
                  />
                ))
              ) : (
                <OfficeEmpty icon="/reports" title="No report jobs on this page">
                  {d.canGenerate
                    ? 'Requested reports will appear here.'
                    : 'Jobs appear here when your reporting access permits them.'}
                </OfficeEmpty>
              )}
            </div>
          ) : (
            <div className="office-list">
              {d.ownReports.length ? (
                d.ownReports.map((file) => (
                  <article key={file.id} className="office-record">
                    <h3>Student PTM report</h3>
                    <p>
                      {file.from} to {file.to} · Expires <OfficeTime value={file.expiresAt} />
                    </p>
                    <button
                      type="button"
                      className="secondary"
                      disabled={downloadBusy}
                      onClick={() => void download(file)}
                    >
                      Download my approved PDF
                    </button>
                  </article>
                ))
              ) : (
                <OfficeEmpty icon="/reports" title="No released reports">
                  Your individual report will appear here after independent release.
                </OfficeEmpty>
              )}
            </div>
          )}
          {(page > 1 || d.hasNext) && (
            <div className="office-actions">
              <button
                type="button"
                className="secondary"
                disabled={page <= 1 || view.loading}
                onClick={() => router.push(route(current, page - 1), { scroll: false })}
              >
                Previous report page
              </button>
              <p className="office-meta">Page {page}</p>
              <button
                type="button"
                className="secondary"
                disabled={!d.hasNext || view.loading}
                onClick={() => router.push(route(current, page + 1), { scroll: false })}
              >
                Next report page
              </button>
            </div>
          )}
        </section>
      )}
      {d?.canAnalytics && current === 'analytics' && (
        <AcademicAnalytics catalog={d.canGenerate} initial={initial} />
      )}
    </div>
  );
}
