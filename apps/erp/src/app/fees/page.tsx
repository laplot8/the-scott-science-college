import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { FeeWorkspace } from '@/components/fee-workspace';
import '../finance-premium.css';
export default async function Fees() {
  const me = await moduleSession(['fees.read']);
  if (me.roles.includes('Principal'))
    return (
      <WorkspaceShell me={me} title="Student payment status">
        <p>Individual payment status is unavailable in this workspace.</p>
      </WorkspaceShell>
    );
  return (
    <WorkspaceShell me={me} title="Fees and student accounts" eyebrow="SYNTHETIC LOCAL FINANCE">
      <FeeWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
    </WorkspaceShell>
  );
}
