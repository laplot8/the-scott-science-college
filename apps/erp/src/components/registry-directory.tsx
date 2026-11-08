'use client';

import Link from 'next/link';
import { useEffect, useId, useState, type ReactNode, type RefObject } from 'react';
import type { Kind } from '@/server/registry/schema';
import {
  paymentStatusResponse,
  statusFilters,
  type PaymentStatus,
} from '@/server/fees/status-contract';
import { domainApi, Feedback, Field, safeForm, Save } from './domain-forms';
import { useDomainView } from './use-domain-view';
import { WorkspaceIcon } from './workspace-icon';

export type RegistryRow = {
  id: string;
  kind: Kind;
  code: string;
  name: string;
  active: boolean;
  version?: number;
  [key: string]: unknown;
};
export type RegistryList = { rows: RegistryRow[]; page: number; limit: number; total: number };
export type EnrollmentRow = {
  _id: string;
  sectionId: string;
  start: string;
  end: string;
  state: string;
  version: number;
};
type Catalog = Partial<Record<Kind, RegistryRow[]>>;
type CatalogRead = { key: string; catalog: Catalog; error: string };
type Snapshot = { data: Record<string, unknown>; active: boolean; version: number };
type Revision = {
  _id: string;
  at: string;
  reason: string;
  before: Snapshot | null;
  after: Snapshot;
};

export function useRegistryCatalog(kinds: string) {
  const [epoch, setEpoch] = useState(0);
  const [read, setRead] = useState<CatalogRead>();
  const key = `${kinds}:${epoch}`;
  useEffect(() => {
    if (!kinds) return;
    const controller = new AbortController();
    Promise.all(
      (kinds.split(',') as Kind[]).map(async (kind) => {
        const path = `records?kind=${kind}&limit=50`;
        const result = await domainApi<RegistryList>(
          'registry',
          path,
          undefined,
          undefined,
          'GET',
          undefined,
          controller.signal,
        );
        return [kind, result.rows] as const;
      }),
    ).then(
      (rows) => {
        if (!controller.signal.aborted)
          setRead({ key, catalog: Object.fromEntries(rows), error: '' });
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          setRead({
            key,
            catalog: {},
            error: error instanceof Error ? error.message : 'Could not load choices.',
          });
      },
    );
    return () => controller.abort();
  }, [kinds, key]);
  const latest = read?.key === key ? read : undefined;
  return {
    catalog: latest?.catalog ?? {},
    error: latest?.error ?? '',
    loading: !!kinds && !latest,
    reload: () => setEpoch((n) => n + 1),
  };
}

export function RegistryStatus({ active }: { active: boolean }) {
  return (
    <span className={`registry-status${active ? ' is-active' : ''}`}>
      {active ? 'Active' : 'Archived'}
    </span>
  );
}

export function RegistryDrawer({
  dialog,
  title,
  children,
  busy = false,
  onClose,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  title: string;
  children: ReactNode;
  busy?: boolean;
  onClose: () => void;
}) {
  const id = useId();
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [dialog]);
  return (
    <dialog
      ref={dialog}
      className="registry-drawer"
      aria-labelledby={id}
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
    >
      <div className="registry-drawer-heading">
        <h2 id={id}>{title}</h2>
        <button
          type="button"
          className="secondary"
          aria-label="Close record panel"
          disabled={busy}
          onClick={() => dialog.current?.close()}
        >
          <WorkspaceIcon href="close" />
        </button>
      </div>
      <div className="registry-drawer-content">{children}</div>
    </dialog>
  );
}

export function RegistryStudentDetails({
  row,
  sections,
  canViewAttendance,
  canCheckFeeStatus,
  openGuardians,
}: {
  row: RegistryRow;
  sections: RegistryRow[];
  canViewAttendance: boolean;
  canCheckFeeStatus: boolean;
  openGuardians?: () => void;
}) {
  const record = useDomainView<RegistryRow>('registry', `records/${row.id}`);
  const [showEnrollment, setShowEnrollment] = useState(false);
  const membership = useDomainView<EnrollmentRow[]>(
    'registry',
    `history/${row.id}`,
    row.kind === 'Student' && showEnrollment && !!record.data && !record.loading,
  );
  if (record.loading) return <p role="status">Loading record…</p>;
  if (record.error || !record.data)
    return <Feedback error={record.error || 'Record unavailable.'} message="" />;
  const detail = record.data;
  return (
    <>
      <div className="registry-record-intro">
        <span className="registry-symbol">
          <WorkspaceIcon href="/registry" />
        </span>
        <div>
          <h3>{detail.name}</h3>
          <p>{detail.code}</p>
        </div>
        <RegistryStatus active={detail.active} />
      </div>
      <dl className="registry-facts">
        <div>
          <dt>Record ID</dt>
          <dd>{detail.id}</dd>
        </div>
        {detail.version !== undefined && (
          <div>
            <dt>Version</dt>
            <dd>{detail.version}</dd>
          </div>
        )}
      </dl>
      {detail.kind === 'Student' && (
        <details onToggle={(event) => setShowEnrollment(event.currentTarget.open)}>
          <summary>Enrollment history</summary>
          {membership.loading ? (
            <p role="status">Loading enrollment…</p>
          ) : membership.error ? (
            <Feedback error={membership.error} message="" />
          ) : membership.data?.length ? (
            <ul className="registry-timeline">
              {membership.data.map((record) => (
                <li key={record._id}>
                  <strong>
                    {sections.find((s) => s.id === record.sectionId)?.name ?? 'Section membership'}
                  </strong>
                  <p>
                    {record.start} to {record.end} (exclusive) · {record.state}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p>No enrollment records for this student.</p>
          )}
        </details>
      )}
      {detail.kind === 'Student' && canViewAttendance && (
        <section className="registry-detail-section" aria-label="Attendance context">
          <h3>Attendance</h3>
          <p>Open Attendance to review the records your account can access.</p>
          <Link href="/attendance" className="button secondary">
            Open attendance
          </Link>
        </section>
      )}
      {detail.kind === 'Student' && openGuardians && (
        <section className="registry-detail-section" aria-label="Guardian contacts">
          <h3>Guardians</h3>
          <p>Choose when to load protected contacts and review consent.</p>
          <button type="button" className="secondary" onClick={openGuardians}>
            Open Guardians
          </button>
        </section>
      )}
      {detail.kind === 'Student' && canCheckFeeStatus && (
        <RegistryFeeStatus studentId={detail.id} />
      )}
    </>
  );
}

const feeLabels: Record<PaymentStatus, string> = {
  Paid: 'Paid',
  Unpaid: 'Unpaid',
  Partial: 'Partial',
  SettledByCredit: 'Settled by credit',
  NoCharge: 'No charge',
};
function RegistryFeeStatus({ studentId }: { studentId: string }) {
  const [period, setPeriod] = useState('');
  const [requested, setRequested] = useState('');
  const query = statusFilters.safeParse({ studentId, period: requested });
  const result = useDomainView<unknown>(
    'fees',
    query.success ? 'status?' + new URLSearchParams(query.data) : 'status',
    query.success,
  );
  const parsed = paymentStatusResponse.safeParse(result.data);
  const status =
    parsed.success && parsed.data.studentId === studentId && parsed.data.period === requested
      ? parsed.data.status
      : undefined;
  return (
    <details>
      <summary>Student fee status</summary>
      <form
        {...safeForm}
        aria-label="Check this student's fee status"
        onSubmit={(event) => {
          event.preventDefault();
          if (requested === period) result.reload();
          else setRequested(period);
        }}
      >
        <Field name="period" label="Fee period start">
          <input
            name="period"
            type="date"
            required
            value={period}
            onChange={(event) => {
              setPeriod(event.currentTarget.value);
              setRequested('');
            }}
          />
        </Field>
        <Save busy={result.loading}>Check fee status</Save>
      </form>
      {result.loading ? (
        <p role="status">Checking status…</p>
      ) : (
        requested &&
        (status && !result.error ? (
          <p role="status">
            <strong className="registry-status">{feeLabels[status]}</strong>
          </p>
        ) : (
          <p role="alert">Fee status is unavailable for this student and period.</p>
        ))
      )}
    </details>
  );
}

const revisionLabels: Record<string, string> = {
  code: 'Identifier',
  name: 'Name',
  state: 'State',
  start: 'Starts',
  end: 'Ends',
  userId: 'Linked account',
  yearId: 'Academic year',
  gradeId: 'Grade',
  programId: 'Program',
  sectionId: 'Section',
  subjectId: 'Subject',
  jobTitle: 'Job title',
  eligibilityVerified: 'Eligibility verified',
  eligibleSubjectIds: 'Eligible subjects',
};
function revisionValue(value: unknown, key: string) {
  if (key.endsWith('Id') || key === 'eligibleSubjectIds') {
    if (Array.isArray(value)) return value.length ? value.join(', ') : 'None';
    return typeof value === 'string' && value ? value : 'None';
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return typeof value === 'string' ? value : '—';
}
function changes(before: Snapshot, after: Snapshot) {
  const fields = Object.entries(revisionLabels).flatMap(([key, label]) => {
    const from = before.data[key],
      to = after.data[key];
    return JSON.stringify(from) === JSON.stringify(to)
      ? []
      : [{ label, from: revisionValue(from, key), to: revisionValue(to, key) }];
  });
  if (before.active !== after.active)
    fields.push({
      label: 'Status',
      from: before.active ? 'Active' : 'Archived',
      to: after.active ? 'Active' : 'Archived',
    });
  return fields;
}
export function RegistryRecordHistory({ row }: { row: RegistryRow }) {
  const history = useDomainView<Revision[]>('registry', `revisions/${row.id}`);
  if (history.loading) return <p role="status">Loading record history…</p>;
  if (history.error) return <Feedback error={history.error} message="" />;
  if (!history.data?.length) return <p>No changes are recorded for this record.</p>;
  return (
    <>
      <div className="registry-record-intro">
        <div>
          <h3>{row.name}</h3>
          <p>{row.code}</p>
        </div>
      </div>
      <ol className="registry-timeline" aria-label="Record changes">
        {history.data.map(({ _id, at, reason, before, after }) => (
          <li key={_id}>
            <div className="registry-history-title">
              <strong>{before ? `Version ${after.version}` : 'Record created'}</strong>
              <time dateTime={at}>
                {new Date(at).toLocaleDateString('en-GB', {
                  timeZone: 'Asia/Karachi',
                  dateStyle: 'medium',
                })}
              </time>
            </div>
            <p>{reason}</p>
            {before ? (
              <dl className="registry-history-fields">
                {changes(before, after).map(({ label, from, to }) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      {from} <span aria-hidden="true">→</span>
                      <span className="visually-hidden"> to </span> {to}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>{String(after.data.name ?? row.name)}</p>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}
