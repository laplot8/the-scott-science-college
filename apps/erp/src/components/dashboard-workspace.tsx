'use client';
import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import type { dashboardView } from '@/server/dashboard/service';
import { useDomainView } from './use-domain-view';
type View = Awaited<ReturnType<typeof dashboardView>>;
export function DashboardWorkspace({ roles, today }: { roles: string[]; today: string }) {
  const params = useSearchParams(),
    router = useRouter(),
    pathname = usePathname();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const { data, error, loading, reload } = useDomainView<View>(
    'dashboard',
    `?${params.toString()}`,
  );
  function update(values: Record<string, string>) {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    router.replace(`${pathname}?${next}`, { scroll: false });
  }
  return (
    <>
      <nav aria-label="Breadcrumb">
        <Link href="/dashboard">Workspace</Link> / Role overview
      </nav>
      <form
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
        <label htmlFor="dashboard-role">Assigned role view</label>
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
        <label htmlFor="dashboard-from">From local date</label>
        <input
          id="dashboard-from"
          type="date"
          name="from"
          defaultValue={params.get('from') ?? today}
          required
        />
        <label htmlFor="dashboard-to">Through local date</label>
        <input
          id="dashboard-to"
          type="date"
          name="to"
          defaultValue={params.get('to') ?? today}
          required
        />
        <label htmlFor="dashboard-section">Section ID (optional)</label>
        <input
          id="dashboard-section"
          name="sectionId"
          defaultValue={params.get('sectionId') ?? ''}
        />
        <button>Apply overview filters</button>
      </form>
      {error && (
        <p role="alert">
          {error} <button onClick={reload}>Retry overview</button>
        </p>
      )}
      {loading && <p role="status">Loading authorized sources…</p>}
      <label htmlFor="exception-search">Search exception label or source ID</label>
      <input
        id="exception-search"
        value={search}
        maxLength={80}
        onChange={(e) => {
          setSearch(e.target.value);
          update({ search: e.target.value });
        }}
      />
      {!loading && data && (
        <>
          <h2>{data.role} overview</h2>
          <p>
            {data.from} through {data.to} · {data.timezone}. Synthetic local records only. Role
            views select assigned responsibilities; each module rechecks your current grants.
          </p>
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
          {!data.cards.length && <p>No summary grants configured for this role.</p>}
          <h2>Continue your work</h2>
          <ul>
            {data.journeys.map((j) => (
              <li key={j.label}>
                <Link href={j.href}>{j.label}</Link>
              </li>
            ))}
            <li>
              <Link href="/account">Account, password and security</Link>
            </li>
          </ul>
          <h2>Operational exceptions</h2>
          <p>
            Queue counts are current; academic exceptions use the selected dates. Opening an item
            rechecks access. No exceptions in a range does not certify a complete academic calendar.
          </p>
          <p role="status">
            {data.total} matching exceptions · page {data.page}
          </p>
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Operational exceptions"
          >
            <table>
              <thead>
                <tr>
                  <th>Exception</th>
                  <th>Source ID</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {data.exceptions.map((e) => (
                  <tr key={`${e.href}:${e.id}`}>
                    <td>{e.label}</td>
                    <td>{e.id}</td>
                    <td>
                      <Link href={e.href}>Open source workspace</Link>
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
          <button onClick={reload}>Refresh overview</button>
        </>
      )}
    </>
  );
}
