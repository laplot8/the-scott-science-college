import Link from 'next/link';
import { WorkspaceIcon } from './workspace-icon';
import { PrincipalFeeStatusShortcut } from './principal-fee-status';
import { principalLinks, principalMetrics, principalQueues } from './principal-overview';
import type {
  PrincipalLink,
  PrincipalMetric,
  PrincipalOverview,
  PrincipalQueue,
} from './principal-overview';

const attendance = [
  ['present', 'Present'],
  ['absent', 'Absent'],
  ['leave', 'Leave'],
  ['notRecorded', 'Not recorded'],
] as const;
const priorityLinks: readonly PrincipalLink[] = [
  '/registry',
  '/attendance',
  '/timetable',
  '/communications',
];
const details: PrincipalMetric[] = [
  'assessments',
  'notices',
  'support',
  'unread',
  'ownPresent',
  'ownAbsent',
  'ownLeave',
  'ownNotRecorded',
  'ownPendingLeave',
];
const count = new Intl.NumberFormat('en-PK');

export function PrincipalHighlights({
  overview,
  queue,
}: {
  overview: PrincipalOverview;
  queue: PrincipalQueue;
}) {
  const [, reviewPath, reviewTitle] = principalQueues[queue];
  const { present, teaching } = overview.metrics;
  const tiles = [
    {
      key: 'students',
      title: 'Active students',
      icon: '/registry',
      context: overview.activeStudents === 0 ? 'No active profiles' : 'Current active profiles',
      value: overview.activeStudents,
    },
    {
      key: 'present',
      title: 'Student attendance',
      icon: '/attendance',
      context: attendance.every(([key]) => overview.metrics[key] === 0)
        ? 'No marks in this range'
        : 'Present marks in range',
      value: present,
    },
    {
      key: 'reviews',
      title: queue === 'approvals' ? 'Pending academic reviews' : reviewTitle,
      icon: '/assessments',
      context: overview.total === 0 ? 'None for these dates' : 'In the selected dates',
      value: overview.journeys.includes(reviewPath) ? overview.total : undefined,
    },
    {
      key: 'teaching',
      title: 'Teaching allocations',
      icon: '/timetable',
      context: teaching === 0 ? 'No allocations in range' : 'Overlap with these dates',
      value: teaching,
    },
  ];
  const visible = tiles.filter(({ value }) => value !== undefined);
  if (!visible.length) return null;
  return (
    <section className="principal-highlights" aria-label="Academic highlights">
      {visible.map(({ key, title, icon, context, value }) => (
        <article key={key} className="principal-kpi" data-principal-metric={key}>
          <div className="principal-kpi-top">
            <span className="principal-symbol">
              <WorkspaceIcon href={icon} />
            </span>
            <strong>{count.format(value!)}</strong>
          </div>
          <h2>{title}</h2>
          <p>{context}</p>
        </article>
      ))}
    </section>
  );
}

function Shortcut({ href }: { href: PrincipalLink }) {
  return (
    <Link className="principal-shortcut" href={href} data-task-href={href}>
      <span className="principal-symbol">
        <WorkspaceIcon href={href} />
      </span>
      <span>{principalLinks[href]}</span>
    </Link>
  );
}

export function PrincipalQuickActions({
  journeys,
  reviewDestination,
  feeStatusDate,
}: {
  journeys: PrincipalOverview['journeys'];
  reviewDestination?: PrincipalLink;
  feeStatusDate?: string;
}) {
  const shortcuts = journeys.filter((href) => href !== reviewDestination);
  if (!shortcuts.length && !feeStatusDate) return null;
  const primary = shortcuts.filter((href) => priorityLinks.includes(href));
  const more = shortcuts.filter((href) => !priorityLinks.includes(href));
  return (
    <nav className="principal-quick-actions" aria-labelledby="principal-actions-title">
      <h2 id="principal-actions-title">Quick actions</h2>
      {(primary.length > 0 || feeStatusDate) && (
        <div className="principal-shortcuts">
          {primary.map((href) => (
            <Shortcut key={href} href={href} />
          ))}
          {feeStatusDate && <PrincipalFeeStatusShortcut today={feeStatusDate} />}
        </div>
      )}
      {more.length > 0 && (
        <details className="principal-more-actions">
          <summary>More actions</summary>
          <div className="principal-shortcuts">
            {more.map((href) => (
              <Shortcut key={href} href={href} />
            ))}
          </div>
        </details>
      )}
    </nav>
  );
}

export function PrincipalAttendance({ metrics }: { metrics: PrincipalOverview['metrics'] }) {
  const rows = attendance.map(([key, label]) => ({ key, label, value: metrics[key] }));
  const available = rows.every(({ value }) => value !== undefined);
  const largest = Math.max(0, ...rows.map(({ value }) => value ?? 0));
  return (
    <section className="principal-analytics" aria-labelledby="principal-attendance-title">
      <div className="principal-section-heading">
        <h2 id="principal-attendance-title">Attendance breakdown</h2>
        <span className="principal-symbol">
          <WorkspaceIcon href="/attendance" />
        </span>
      </div>
      {available ? (
        <figure className="principal-attendance-chart">
          <figcaption>
            {largest === 0 ? 'No attendance marks for these dates.' : 'Student marks by period.'}{' '}
            Absences count when recorded.
          </figcaption>
          <dl className="principal-bars">
            {rows.map(({ key, label, value }) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>
                  <span className={`principal-bar bar-${key}`} aria-hidden="true">
                    <span style={{ width: largest ? `${(value! / largest) * 100}%` : '0%' }} />
                  </span>
                  <span>{count.format(value!)}</span>
                </dd>
              </div>
            ))}
          </dl>
        </figure>
      ) : (
        <p>Attendance counts are unavailable for this view.</p>
      )}
    </section>
  );
}

export function PrincipalLearning({ value }: { value?: number }) {
  if (value === undefined) return null;
  return (
    <section className="principal-learning" aria-labelledby="principal-learning-title">
      <span className="principal-symbol">
        <WorkspaceIcon href="/learning" />
      </span>
      <div>
        <h2 id="principal-learning-title">Learning activity</h2>
        <p>{value === 0 ? 'No items for these dates' : 'Visible items for these dates'}</p>
      </div>
      <strong>
        {count.format(value)}
        <span className="visually-hidden"> learning items</span>
      </strong>
    </section>
  );
}

export function PrincipalDetails({ metrics }: { metrics: PrincipalOverview['metrics'] }) {
  const visible = details.filter((key) => metrics[key] !== undefined);
  return (
    <details className="principal-details">
      <summary>More academic and school activity</summary>
      {visible.length ? (
        <dl className="principal-secondary">
          {visible.map((key) => (
            <div key={key} data-principal-metric={key}>
              <dt>{principalMetrics[key][2]}</dt>
              <dd>
                <strong>{count.format(metrics[key]!)}</strong>
                <span>{principalMetrics[key][3]}</span>
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>No additional counts are available in this view.</p>
      )}
    </details>
  );
}
