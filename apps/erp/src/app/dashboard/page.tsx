import { SessionNavigation } from '@/components/identity-forms';
import { pageSession } from '@/server/identity/page-guard';
import { Suspense } from 'react';
import { DashboardWorkspace } from '@/components/dashboard-workspace';
import { localDate } from '@/server/identity/policy';
export default async function Dashboard() {
  const me = await pageSession();
  return (
    <section className="panel wide">
      <p className="eyebrow">AUTHENTICATED WORKSPACE</p>
      <h1>Welcome, {me.displayName}</h1>
      <p>Active roles: {me.roles.join(', ')}.</p>
      <SessionNavigation me={me} />
      <Suspense fallback={<p role="status">Loading overview…</p>}>
        <DashboardWorkspace roles={me.roles} today={localDate()} />
      </Suspense>
    </section>
  );
}
