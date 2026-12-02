'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useState } from 'react';
import type { dashboardView } from '@/server/dashboard/service';
import { useDomainView } from './use-domain-view';
import { SearchField } from './workspace-filters';
import { Field } from './domain-forms';
import { TeacherOverview } from './teacher-overview';
import { StudentOverview } from './student-overview';
import { taskLabel } from './navigation-groups';
import { WorkspaceIcon } from './workspace-icon';
type View = Awaited<ReturnType<typeof dashboardView>>;
const presentation: Record<
  string,
  {
    description: string;
    activity: string;
    queue: string;
    empty: string;
    tasks: Record<string, string>;
    metrics: string[];
  }
> = {
  Teacher: {
    description: 'Your classes and teaching priorities.',
    activity: 'Teaching activity',
    queue: 'Teaching follow-up',
    empty: 'No teaching tasks to review for these dates.',
    tasks: {
      '/timetable': 'Timetable',
      '/attendance': 'Attendance',
      '/learning': 'Homework',
      '/assessments': 'Assessments',
    },
    metrics: [
      'Effective teaching allocations',
      'Unpublished assessments',
      'Unread internal notifications',
    ],
  },
  Student: {
    description: 'Your classes, homework and results.',
    activity: 'My academics',
    queue: 'My follow-up',
    empty: 'No follow-up items for these dates.',
    tasks: {
      '/timetable': 'My timetable',
      '/learning': 'Homework',
      '/attendance': 'Attendance',
      '/assessments': 'Results',
    },
    metrics: [
      'Student attendance · Present',
      'Published result records',
      'Unread internal notifications',
    ],
  },
  Clerk: {
    description: 'Your college office overview.',
    activity: 'Office activity',
    queue: 'Office priorities',
    empty: 'No office tasks to review for these dates.',
    tasks: {
      '/registry': 'Students',
      '/fees': 'Fees & receipts',
      '/communications': 'Messages & notices',
      '/payroll': 'Salary & Khata',
    },
    metrics: ['Pending fee approvals', 'Visible support cases', 'Unread internal notifications'],
  },
  Staff: {
    description: 'Your attendance, leave and personal workspace.',
    activity: 'My activity',
    queue: 'My follow-up',
    empty: 'No follow-up items for these dates.',
    tasks: {
      '/attendance': 'Attendance & leave',
      '/payroll': 'Payslips',
      '/communications': 'Notices',
      '/registry': 'My profile',
    },
    metrics: [
      'Own attendance · Present',
      'Own pending leave',
      'Own approved payslips',
      'Unread internal notifications',
    ],
  },
};

const metrics: Record<string, { label: string; tone: string; note?: string }> = {
  'Effective teaching allocations': {
    label: 'Teaching assignments',
    tone: 'blue',
    note: 'Active in this range',
  },
  'Unpublished assessments': {
    label: 'Unpublished assessments',
    tone: 'gold',
  },
  'Student attendance · Present': {
    label: 'Class periods present',
    tone: 'teal',
    note: 'Recorded periods only',
  },
  'Own attendance · Present': {
    label: 'Days marked present',
    tone: 'teal',
    note: 'Recorded days only',
  },
  'Own pending leave': {
    label: 'Pending leave',
    tone: 'gold',
    note: 'Awaiting a decision',
  },
  'Own approved payslips': { label: 'Approved payslips', tone: 'blue' },
  'Published result records': { label: 'Published results', tone: 'blue' },
  'Unread internal notifications': {
    label: 'Unread notifications',
    tone: 'slate',
  },
  'Visible support cases': { label: 'Support cases', tone: 'blue' },
  'Pending fee approvals': { label: 'Pending fee approvals', tone: 'gold' },
  'Visible notices': { label: 'Notices', tone: 'slate' },
};

const localDateLabel = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const dateLabel = (date: string) => localDateLabel.format(new Date(date + 'T12:00:00Z'));

function prioritize<T>(items: readonly T[], keys: string[], field: (item: T) => string) {
  const rank = (item: T) => {
    const index = keys.indexOf(field(item));
    return index === -1 ? keys.length : index;
  };
  return [...items].sort((a, b) => rank(a) - rank(b));
}

export function DashboardWorkspace({
  roles,
  today,
  actions = [],
  userId = '',
}: {
  roles: string[];
  today: string;
  actions?: string[];
  userId?: string;
}) {
  const params = useSearchParams(),
    router = useRouter(),
    pathname = usePathname();
  const [searchRequested, setSearchRequested] = useState(false);
  const query = new URLSearchParams(params);
  query.delete('overview');
  const { data, error, loading, reload } = useDomainView<View>(
    'dashboard',
    `?${query}`,
    !roles.includes('Principal'),
  );
  function update(values: Record<string, string>) {
    const next = new URLSearchParams(params);
    next.set('overview', '1');
    if (!('page' in values)) next.delete('page');
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    router.push(`${pathname}?${next}`, { scroll: false });
  }
  // The server-validated selected role chooses presentation only; actual grants enable source reads.
  const officeRegistry = actions.includes('registry.manage') || actions.includes('registry.roster');
  const teachingView =
    data?.role === 'Teacher' &&
    actions.includes('learning.write') &&
    (actions.includes('schedule.read') || actions.includes('learning.read'));
  const studentView =
    data?.role === 'Student' &&
    !!userId &&
    !actions.includes('learning.write') &&
    !actions.includes('learning.monitor') &&
    !actions.includes('schedule.manage');
  const staffView =
    data?.role === 'Staff' &&
    actions.some((a) =>
      ['profile.read', 'attendance.read', 'payroll.read', 'notice.read'].includes(a),
    );
  if (roles.includes('Principal') || data?.role === 'Principal') return null;
  const role = data?.role ?? roles[0];
  const design = presentation[role];
  const journeys = data?.journeys ?? [];
  const search = params.get('search') ?? '';
  const showSearch = Boolean(searchRequested || search || data?.total || (data && data.page > 1));
  // Match the existing self-service payroll page guard when the overview omits its shortcut.
  const showOwnPay =
    staffView &&
    actions.includes('payroll.read') &&
    !journeys.some((item) => item.href === '/payroll');
  const taskJourneys = showOwnPay
    ? [
        ...journeys,
        {
          label: 'View salary and payslips',
          href: '/payroll',
          action: 'payroll.read' as const,
          roles: ['Staff' as const],
        },
      ]
    : journeys;
  const overviewFilters = (
    <form
      className="overview-filters"
      aria-label="Overview filters"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        update({
          role: String(f.get('role') ?? roles[0] ?? ''),
          from: String(f.get('from')),
          to: String(f.get('to')),
          sectionId: String(f.get('sectionId')),
        });
      }}
    >
      {roles.length > 1 && (
        <Field name="role" label="Assigned role view">
          <select
            key={params.get('role')}
            id="dashboard-role"
            name="role"
            defaultValue={params.get('role') ?? roles[0]}
          >
            {roles.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </Field>
      )}
      <Field name="from" label="From local date">
        <input
          key={`from:${params.get('from')}`}
          id="dashboard-from"
          type="date"
          name="from"
          defaultValue={params.get('from') ?? today}
          required
        />
      </Field>
      <Field name="to" label="Through local date">
        <input
          key={`to:${params.get('to')}`}
          id="dashboard-to"
          type="date"
          name="to"
          defaultValue={params.get('to') ?? today}
          required
        />
      </Field>
      <Field name="sectionId" label="Section reference (optional)">
        <input
          key={`section:${params.get('sectionId')}`}
          id="dashboard-section"
          name="sectionId"
          defaultValue={params.get('sectionId') ?? ''}
        />
      </Field>
      <button>Apply overview filters</button>
    </form>
  );
  return (
    <div className="dashboard-workspace role-dashboard">
      <header className="role-dashboard-welcome">
        <div>
          <Link href="/dashboard">Home</Link>
          <h1>Activity & follow-up</h1>
          <p>{design?.description ?? 'Choose a task to get started.'}</p>
        </div>
        <div className="role-dashboard-tools">
          <span className="role-dashboard-date">
            <WorkspaceIcon href="/timetable" />
            <time dateTime={data?.from ?? today}>{dateLabel(data?.from ?? today)}</time>
            {data && data.to !== data.from && (
              <>
                – <time dateTime={data.to}>{dateLabel(data.to)}</time>
              </>
            )}
          </span>
          <button type="button" onClick={reload} disabled={loading}>
            Refresh overview
          </button>
        </div>
      </header>
      {!loading && data && <DashboardSummary data={data} />}
      {!loading && data && (
        <DashboardTasks journeys={taskJourneys} officeRegistry={officeRegistry} role={data.role} />
      )}
      {error && (
        <div role="alert" className="dashboard-state error">
          <p>{error}</p>
          <button type="button" onClick={reload}>
            Retry overview
          </button>
        </div>
      )}
      {loading && (
        <p role="status" className="dashboard-state">
          Loading authorized sources…
        </p>
      )}
      {!loading && data && teachingView && (
        <TeacherOverview
          today={today}
          canSchedule={actions.includes('schedule.read')}
          canLearning={actions.includes('learning.read')}
        />
      )}
      {!loading && data && studentView && (
        <StudentOverview
          today={today}
          userId={userId}
          canSchedule={actions.includes('schedule.read')}
          canLearning={actions.includes('learning.read')}
        />
      )}
      {(data || search || searchRequested) && (
        <section className="daily-queue" aria-labelledby="dashboard-review-title">
          <div className="daily-queue-heading">
            <h2 id="dashboard-review-title">{design?.queue ?? 'Follow-up'}</h2>
            {!loading && data && data.total > 0 && (
              <span className="role-dashboard-count" role="status">
                {data.total} {data.total === 1 ? 'item' : 'items'}
                {data.hasNext || data.page > 1 ? ` · Page ${data.page}` : ''}
              </span>
            )}
          </div>
          {showSearch && (
            <div className="dashboard-exception-tools">
              <SearchField
                name="search"
                label="Search tasks"
                value={search}
                onValue={(value) => {
                  setSearchRequested(true);
                  update({ search: value });
                }}
              />
            </div>
          )}
          {!loading &&
            data &&
            (data.exceptions.length ? (
              <div
                className="table-wrap daily-queue-table"
                tabIndex={0}
                role="region"
                aria-label="Follow-up items"
              >
                <table>
                  <caption className="visually-hidden">Follow-up items</caption>
                  <thead>
                    <tr>
                      <th scope="col">Item</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.exceptions.map((e) => (
                      <tr key={`${e.href}:${e.id}`}>
                        <td>
                          {e.label}
                          <details className="daily-source">
                            <summary>Source reference</summary>
                            <p>{e.id}</p>
                          </details>
                        </td>
                        <td>
                          <Link className="daily-action-link" href={e.href}>
                            {taskLabel(e.href, 'View item', officeRegistry)}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="daily-empty">
                {search ? 'No items match your search.' : (design?.empty ?? 'No follow-up items.')}
              </p>
            ))}
          {!loading && data && (data.page > 1 || data.hasNext) && (
            <div className="actions">
              <button
                type="button"
                className="secondary"
                disabled={data.page === 1}
                onClick={() => update({ page: String(data.page - 1) })}
              >
                Previous items
              </button>
              <button
                type="button"
                className="secondary"
                disabled={!data.hasNext}
                onClick={() => update({ page: String(data.page + 1) })}
              >
                Next items
              </button>
            </div>
          )}
        </section>
      )}
      {!loading && data && <DashboardMetricDetails data={data} />}
      <details className="daily-filters">
        <summary>Overview dates and filters</summary>
        {overviewFilters}
      </details>
    </div>
  );
}

function DashboardSummary({ data }: { data: View }) {
  const priorities = presentation[data.role]?.metrics ?? [];
  const primary = prioritize(
    data.cards.filter((card) => priorities.includes(card.label)),
    priorities,
    (card) => card.label,
  ).slice(0, 3);
  if (!primary.length) return null;
  return (
    <section className="daily-summary" aria-label={presentation[data.role]?.activity ?? 'Overview'}>
      <div className="role-dashboard-metrics">
        {primary.map((card) => (
          <article
            className="role-dashboard-metric"
            data-tone={metrics[card.label].tone}
            key={card.label}
          >
            <div className="role-dashboard-metric-top">
              <span className="role-dashboard-symbol">
                <WorkspaceIcon href={card.href} />
              </span>
              <strong>{card.value}</strong>
            </div>
            <h2>{metrics[card.label].label}</h2>
            {metrics[card.label].note && <p>{metrics[card.label].note}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}

function DashboardTasks({
  journeys,
  officeRegistry,
  role,
}: {
  journeys: View['journeys'];
  officeRegistry: boolean;
  role: View['role'];
}) {
  const labels = presentation[role]?.tasks ?? {};
  const primary = prioritize(journeys, Object.keys(labels), (journey) => journey.href).slice(0, 4);
  const secondary = journeys.filter(
    (journey) => !primary.includes(journey) && journey.href !== '/account',
  );
  return (
    <section className="dashboard-tasks" aria-label="Your available tasks">
      <h2>Quick actions</h2>
      <ul className="dashboard-journeys">
        {primary.map((journey) => (
          <li key={journey.href}>
            <Link href={journey.href}>
              <span className="role-dashboard-symbol">
                <WorkspaceIcon href={journey.href} />
              </span>
              <span>
                {labels[journey.href] ?? taskLabel(journey.href, journey.label, officeRegistry)}
              </span>
              <span className="role-dashboard-arrow" aria-hidden="true">
                ›
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <details className="dashboard-more-tasks">
        <summary>More tasks and account</summary>
        <ul className="dashboard-journeys">
          {secondary.map((journey) => (
            <li key={journey.href}>
              <Link href={journey.href}>
                {taskLabel(journey.href, journey.label, officeRegistry)}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/account">Account and security</Link>
          </li>
        </ul>
      </details>
    </section>
  );
}

function DashboardMetricDetails({ data }: { data: View }) {
  if (!data.cards.length) return null;
  return (
    <details className="daily-filters role-dashboard-metric-details">
      <summary>Summary details</summary>
      <dl>
        {data.cards.map((card) => (
          <div key={card.label}>
            <dt>
              <Link href={card.href}>{metrics[card.label]?.label ?? card.label}</Link>
            </dt>
            <dd>
              <strong>{card.value}</strong>
              {card.basis && <span>{card.basis}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
