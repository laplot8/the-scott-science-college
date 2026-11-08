'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Field } from './domain-forms';
import { WorkspaceIcon } from './workspace-icon';
import {
  PrincipalAttendance,
  PrincipalDetails,
  PrincipalHighlights,
  PrincipalLearning,
  PrincipalQuickActions,
} from './principal-dashboard';
import { principalQueues } from './principal-overview';
import type { PrincipalFilters, PrincipalOverview, PrincipalQueue } from './principal-overview';

const filterDay = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Karachi',
});
const localDate = (value: string) => new Date(`${value}T12:00:00+05:00`);

function rangeLabel(from: string, to: string) {
  const first = localDate(from),
    last = localDate(to);
  if (Number.isNaN(+first) || Number.isNaN(+last) || first > last) return 'Choose dates';
  return from === to ? filterDay.format(first) : filterDay.formatRange(first, last);
}

export function PrincipalWorkspace({
  overview,
  errorCode,
  filters,
  today,
  canCheckFeeStatus = false,
}: {
  overview?: PrincipalOverview;
  errorCode?: string;
  filters: PrincipalFilters;
  today: string;
  canCheckFeeStatus?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const from = filters.from ?? overview?.from ?? today;
  const to = filters.to ?? overview?.to ?? from;
  const update = (changes: Partial<PrincipalFilters>) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...filters, page: undefined, ...changes })) {
      if (value) next.set(key, value);
    }
    startTransition(() => router.push(`/dashboard?${next}`, { scroll: false }));
  };
  const refresh = () => startTransition(() => router.refresh());
  const view = errorCode ? undefined : overview;
  const reviewPath = principalQueues[filters.queue][1];
  const reviewDestination = view?.journeys.includes(reviewPath) ? reviewPath : undefined;
  const invalidFilters =
    errorCode === 'INVALID_RANGE' || errorCode === 'INVALID_INPUT' || errorCode === 'INVALID_DATE';
  return (
    <div className="principal-premium">
      <div className="principal-welcome">
        <div className="principal-greeting">
          <p className="principal-kicker">College overview</p>
          <h1>Good day, Principal</h1>
          <p>Academic activity and priorities for your college.</p>
        </div>
        <div className="principal-toolbar">
          <details
            className="principal-range"
            key={`range:${from}:${to}:${filters.sectionId}`}
            open={invalidFilters ? true : undefined}
          >
            <summary>
              <WorkspaceIcon href="/timetable" />
              <span>{rangeLabel(from, to)}</span>
              <span className="visually-hidden">Change academic dates or section</span>
            </summary>
            <form
              aria-label="Overview filters"
              onSubmit={(event) => {
                event.preventDefault();
                if (pending) return;
                const fields = new FormData(event.currentTarget);
                update({
                  from: String(fields.get('from')),
                  to: String(fields.get('to')),
                  sectionId: String(fields.get('sectionId') ?? ''),
                });
              }}
            >
              <Field name="from" label="From local date" type="date" defaultValue={from} required />
              <Field name="to" label="Through local date" type="date" defaultValue={to} required />
              <details className="principal-advanced" open={filters.sectionId ? true : undefined}>
                <summary>Section filter</summary>
                <Field
                  name="sectionId"
                  label="Section reference (optional)"
                  defaultValue={filters.sectionId ?? ''}
                />
              </details>
              <button disabled={pending}>Apply overview filters</button>
            </form>
          </details>
          <button type="button" className="principal-refresh" disabled={pending} onClick={refresh}>
            {pending ? 'Loading…' : 'Refresh'}
          </button>
        </div>
      </div>
      {pending && (
        <p className="principal-state" role="status">
          Updating the overview…
        </p>
      )}
      {!pending && errorCode && (
        <section className="principal-state" role="alert">
          {errorCode === 'MFA_REQUIRED' ? (
            <>
              <h2>Verify to open the overview</h2>
              <p>The server requires a recent authenticator check for part of this overview.</p>
              <Link className="button" href="/account?stepUp=dashboard">
                Verify authenticator
              </Link>
            </>
          ) : errorCode === 'UNAUTHORIZED' ? (
            <>
              <h2>Your session has ended</h2>
              <Link className="button" href="/sign-in">
                Sign in again
              </Link>
            </>
          ) : (
            <>
              <h2>{invalidFilters ? 'Check your overview filters' : 'Overview unavailable'}</h2>
              <p>
                {invalidFilters
                  ? 'Choose a valid range of up to 31 local dates and check any section reference.'
                  : 'The overview could not be loaded. Refresh or check your access.'}
              </p>
            </>
          )}
        </section>
      )}
      {view && (
        <div className="principal-content" aria-busy={pending || undefined}>
          <PrincipalHighlights overview={view} queue={filters.queue} />
          <div className="principal-insights">
            <PrincipalAttendance metrics={view.metrics} />
            <div className="principal-priorities">
              <NeedsAttention view={view} queue={filters.queue} update={update} pending={pending} />
              <PrincipalLearning value={view.metrics.learning} />
            </div>
          </div>
          <PrincipalQuickActions
            journeys={view.journeys}
            reviewDestination={reviewDestination}
            feeStatusDate={canCheckFeeStatus ? today : undefined}
          />
          <PrincipalDetails metrics={view.metrics} />
        </div>
      )}
    </div>
  );
}

function NeedsAttention({
  view,
  queue,
  update,
  pending,
}: {
  view: PrincipalOverview;
  queue: PrincipalQueue;
  update: (changes: Partial<PrincipalFilters>) => void;
  pending: boolean;
}) {
  const [, path, name, reviewName] = principalQueues[queue];
  const available = (Object.keys(principalQueues) as PrincipalQueue[]).filter((key) =>
    view.journeys.includes(principalQueues[key][1]),
  );
  const canOpen = view.journeys.includes(path);
  return (
    <section className="principal-review" aria-labelledby="principal-review-title">
      <div className="principal-section-heading">
        <h2 id="principal-review-title">Needs attention</h2>
        {canOpen && (
          <Link href={path} data-task-href={path} className="principal-review-link">
            {path === '/timetable' ? 'Open timetable' : 'Open assessments'}{' '}
            <span aria-hidden="true">↗</span>
          </Link>
        )}
      </div>
      <div className="principal-review-status" role="status">
        <span>{name}</span>
        <span className="principal-review-count" data-pending={view.total > 0 || undefined}>
          {view.total.toLocaleString('en-PK')} {view.total === 1 ? 'item' : 'items'}
        </span>
      </div>
      {available.length > 0 && (available.length > 1 || !available.includes(queue)) && (
        <details className="principal-review-filters">
          <summary>Change review category</summary>
          <Field name="queue" label="Review category">
            <select
              value={available.includes(queue) ? queue : ''}
              aria-disabled={pending || undefined}
              onChange={(event) => {
                if (!pending) update({ queue: event.currentTarget.value as PrincipalQueue });
              }}
            >
              {!available.includes(queue) && (
                <option value="" disabled>
                  Choose a category
                </option>
              )}
              {available.map((key) => (
                <option key={key} value={key}>
                  {principalQueues[key][2]}
                </option>
              ))}
            </select>
          </Field>
        </details>
      )}
      {view.reviews.length ? (
        <details className="principal-review-records">
          <summary>Record references{view.page > 1 ? ` · page ${view.page}` : ''}</summary>
          <ul className="principal-review-list">
            {view.reviews.map((id) => (
              <li key={id}>
                <strong>{reviewName}</strong>
                <code>{id}</code>
              </li>
            ))}
          </ul>
        </details>
      ) : (
        <p>
          {canOpen
            ? view.total > 0
              ? 'No records on this page.'
              : 'Nothing to review for these dates.'
            : 'Choose an available category to review its records.'}
        </p>
      )}
      {canOpen && (view.page > 1 || view.hasNext) && (
        <div className="principal-pagination" aria-label="Review pagination">
          <button
            type="button"
            disabled={view.page === 1}
            aria-disabled={pending || undefined}
            onClick={() => {
              if (!pending) update({ page: String(view.page - 1) });
            }}
          >
            Previous
          </button>
          <span>Page {view.page}</span>
          <button
            type="button"
            disabled={!view.hasNext}
            aria-disabled={pending || undefined}
            onClick={() => {
              if (!pending) update({ page: String(view.page + 1) });
            }}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
