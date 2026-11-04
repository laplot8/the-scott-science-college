import { WorkspaceShell } from '@/components/workspace-shell';
import { pageSession } from '@/server/identity/page-guard';
import { Suspense } from 'react';
import { DashboardWorkspace } from '@/components/dashboard-workspace';
import { localDate } from '@/server/identity/policy';
export default async function Dashboard() {
  const me = await pageSession();
  return (
    <WorkspaceShell me={me} title="Dashboard" eyebrow="YOUR COLLEGE WORKSPACE">
      <Suspense fallback={<p role="status">Loading overview…</p>}>
        <DashboardWorkspace
          roles={me.roles}
          actions={me.actions}
          userId={me.id}
          today={localDate()}
        />
      </Suspense>
    </WorkspaceShell>
  );
}
