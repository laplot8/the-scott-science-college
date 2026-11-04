import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { FeeWorkspace } from '@/components/fee-workspace';
export default async function Fees() {
  const me = await moduleSession(['fees.read']);
  return (
    <WorkspaceShell me={me} title="Fees and student accounts" eyebrow="SYNTHETIC LOCAL FINANCE">
      <p>
        Exact PKR accounting with independent approval and retained receipts. Institutional fee
        rules remain PolicyPending; live finance is disabled.
      </p>
      <FeeWorkspace
        csrf={me.csrf}
        actions={me.actions}
        userId={me.id}
        officePresentation={me.roles.includes('Clerk')}
      />
    </WorkspaceShell>
  );
}
