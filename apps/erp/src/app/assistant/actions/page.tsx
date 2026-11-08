import { pageSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { ActionWorkspace } from '@/components/action-workspace';
export default async function Actions() {
  const me = await pageSession();
  if (me.roles.includes('Principal'))
    return (
      <WorkspaceShell me={me} title="Review and confirm an action">
        <p>Assistant actions are unavailable in the Principal workspace.</p>
      </WorkspaceShell>
    );
  return (
    <WorkspaceShell
      me={me}
      title="Review and confirm an action"
      eyebrow="PRIVATE SYNTHETIC GUARDED ACTIONS"
    >
      <ActionWorkspace csrf={me.csrf} />
    </WorkspaceShell>
  );
}
