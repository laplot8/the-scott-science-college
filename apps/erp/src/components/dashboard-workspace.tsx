'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useState } from 'react';
import { PrincipalQueues, PrincipalDetails } from './principal-dashboard';
import type { dashboardView } from '@/server/dashboard/service';
import { useDomainView } from './use-domain-view';
import { SearchField } from './workspace-filters';
import { Field } from './domain-forms';
import { TeacherOverview } from './teacher-overview';
import { StudentOverview } from './student-overview';
import { staffTaskLabel } from './staff-presentation';
import { taskLabel } from './navigation-groups';
type View = Awaited<ReturnType<typeof dashboardView>>;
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
  const { data, error, loading, reload } = useDomainView<View>(
    'dashboard',
    `?${params.toString()}`,
  );
  function update(values: Record<string, string>) {
    const next = new URLSearchParams(params);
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
  const clerkView = data?.role === 'Clerk' && officeRegistry;
  const staffView =
    data?.role === 'Staff' &&
    actions.some((a) =>
      ['profile.read', 'attendance.read', 'payroll.read', 'notice.read'].includes(a),
    );
  // Remember only the returned presentation role when an error clears the DTO,
  // so its corrective filters stay discoverable. This grants no source access.
  const [lastPrincipal, setLastPrincipal] = useState(data?.role === 'Principal');
  if (data && (data.role === 'Principal') !== lastPrincipal)
    setLastPrincipal(data.role === 'Principal');
  const principalView = data ? data.role === 'Principal' : lastPrincipal;
  const overviewFilters = (
    <form
      className="overview-filters"
      aria-label="Overview filters"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        update({
          role: String(f.get('role')),
          from: String(f.get('from')),
          to: String(f.get('to')),
          sectionId: String(f.get('sectionId')),
        });
      }}
    >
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
      <Field name="sectionId" label="Section ID (optional)">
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
    <div
      className={`dashboard-workspace${principalView ? ' principal-experience' : ''}${teachingView ? ' teacher-experience' : ''}${studentView ? ' student-experience student-dashboard' : ''}${clerkView ? ' clerk-experience clerk-dashboard' : ''}${staffView ? ' staff-experience staff-dashboard' : ''}`}
    >
      {!loading && data && (
        <div className="dashboard-intro">
          <h2>
            {studentView
              ? 'My student dashboard'
              : clerkView
                ? 'My office dashboard'
                : `${data.role} overview`}
          </h2>
          <p className="dashboard-guide">
            {principalView
              ? 'Choose a task or review a queue. Each summary retains its own date and source basis.'
              : 'Choose a task to get started. The summaries below use your selected dates.'}
          </p>
          <p>
            {data.from} through {data.to} · {data.timezone}. Synthetic local records only.
          </p>
          {principalView && (
            <button type="button" onClick={reload}>
              Refresh overview
            </button>
          )}
        </div>
      )}
      {!loading && data && (
        <DashboardTasks
          journeys={data.journeys}
          officeRegistry={officeRegistry}
          student={studentView}
          clerk={clerkView}
          staff={staffView}
          principal={data.role === 'Principal'}
        />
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
      {principalView ? (
        <>
          <p className="principal-filter-context">
            Selected role: {data?.role ?? 'Principal'} · Section:{' '}
            {data?.sectionId || params.get('sectionId') || 'All authorized sections'}
          </p>
          {(!data || loading) && (
            <p className="principal-filter-context">
              Requested dates: {params.get('from') ?? today} through {params.get('to') ?? today}.
            </p>
          )}
          <details className="principal-filter-disclosure" open={error ? true : undefined}>
            <summary>Adjust overview filters</summary>
            {overviewFilters}
          </details>
        </>
      ) : (
        overviewFilters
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
      {!loading && data && (
        <>
          <p className="dashboard-scope-note">
            Role views select assigned responsibilities; each module rechecks your current grants.
          </p>
          {principalView ? (
            <PrincipalQueues cards={data.cards} />
          ) : (
            <div className="dashboard-grid">
              {data.cards.map((c) => (
                <article className="summary" key={c.label}>
                  <h3>
                    <Link href={c.href}>{c.label}</Link>
                  </h3>
                  <strong>{c.value}</strong>
                  <p>{c.basis}</p>
                </article>
              ))}
            </div>
          )}
          {!data.cards.length && <p>No summary grants configured for this role.</p>}
          <h2>Items to review</h2>
          <p>
            Queue counts are current; academic exceptions use the selected dates. Opening an item
            rechecks access. No exceptions in a range does not certify a complete academic calendar.
          </p>
          <div className="dashboard-exception-tools">
            <SearchField
              name="search"
              label="Search exception label or source ID"
              value={params.get('search') ?? ''}
              onValue={(value) => update({ search: value })}
            />
            <p role="status">
              {data.total} matching exceptions · page {data.page}
            </p>
          </div>
          {data.exceptions.length > 0 && (
            <p id="dashboard-table-scroll-hint" className="dashboard-table-scroll-hint">
              Scroll horizontally when columns extend beyond this panel.
            </p>
          )}
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Items to review"
            aria-describedby={
              data.exceptions.length > 0 ? 'dashboard-table-scroll-hint' : undefined
            }
          >
            <table>
              <caption className="visually-hidden">Authorized operational exceptions</caption>
              <thead>
                <tr>
                  <th scope="col">Exception</th>
                  <th scope="col">Source ID</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.exceptions.map((e) => (
                  <tr key={`${e.href}:${e.id}`}>
                    <td>{e.label}</td>
                    <td>{e.id}</td>
                    <td>
                      <Link href={e.href}>{taskLabel(e.href, 'View item', officeRegistry)}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!data.exceptions.length && <p>No visible matching exceptions.</p>}
          <div className="actions">
            <button
              disabled={data.page === 1}
              onClick={() => update({ page: String(data.page - 1) })}
            >
              Previous exceptions
            </button>
            <button
              disabled={!data.hasNext}
              onClick={() => update({ page: String(data.page + 1) })}
            >
              Next exceptions
            </button>
          </div>
          {principalView && <PrincipalDetails cards={data.cards} />}
          <details>
            <summary>Synthetic demonstration tour</summary>
            <ol>
              <li>Open your profile and verify the synthetic identity.</li>
              <li>
                Follow a permitted workspace above; choose source records and complete its explicit
                confirmation.
              </li>
              <li>Return to this overview and refresh to reconcile persisted outcomes.</li>
              <li>
                Use Account & security to sign out. Privileged reviews require fresh MFA and another
                approver.
              </li>
            </ol>
          </details>
          {!principalView && <button onClick={reload}>Refresh overview</button>}
        </>
      )}
    </div>
  );
}

function DashboardTasks({
  journeys,
  officeRegistry,
  student = false,
  clerk = false,
  staff = false,
  principal = false,
}: {
  journeys: View['journeys'];
  officeRegistry: boolean;
  student?: boolean;
  clerk?: boolean;
  staff?: boolean;
  principal?: boolean;
}) {
  const priority = principal
    ? ['/registry', '/attendance', '/fees', '/reports', '/assessments']
    : clerk
      ? ['/registry', '/fees', '/payroll', '/attendance']
      : staff
        ? ['/registry', '/attendance', '/payroll', '/communications']
        : ['/timetable', '/learning', '/assessments'];
  const ordered =
    student || clerk || staff || principal
      ? [...journeys].sort((a, b) => {
          const rank = (href: string) => {
            const i = priority.indexOf(href);
            return i < 0 ? priority.length : i;
          };
          return rank(a.href) - rank(b.href);
        })
      : journeys;
  const compact = ordered.length > 5;
  const primary = compact ? ordered.slice(0, 4) : ordered;
  const secondary = compact ? ordered.slice(4) : [];
  const links = (items: View['journeys']) =>
    items.map((j) => (
      <li key={j.label}>
        <Link href={j.href}>
          {staff
            ? staffTaskLabel(j.href, taskLabel(j.href, j.label, officeRegistry))
            : clerk && j.href === '/registry'
              ? 'Find students and registry records'
              : student && j.href === '/learning'
                ? 'View homework, diary and submissions'
                : taskLabel(j.href, j.label, officeRegistry)}
        </Link>
      </li>
    ));
  return (
    <section className="dashboard-tasks" aria-label="Your available tasks">
      <h2>
        {student
          ? 'My daily tasks'
          : clerk
            ? 'Daily office tasks'
            : staff
              ? 'My staff tasks'
              : 'Continue your work'}
      </h2>
      <ul className="dashboard-journeys">{links(primary)}</ul>
      {secondary.length > 0 && (
        <details className="dashboard-more-tasks">
          <summary>More tasks</summary>
          <ul className="dashboard-journeys">{links(secondary)}</ul>
        </details>
      )}
      <ul className="dashboard-journeys">
        <li>
          <Link href="/account">Account, password and security</Link>
        </li>
      </ul>
    </section>
  );
}
