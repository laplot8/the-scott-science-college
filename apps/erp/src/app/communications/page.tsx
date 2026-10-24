import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { CommunicationWorkspace } from '@/components/communication-workspace';
export default async function Communications() {
  const me = await moduleSession(['notice.read']);
  return (
    <WorkspaceShell
      me={me}
      title="Notices, notifications and support"
      eyebrow="SYNTHETIC PRIVATE COMMUNICATIONS"
    >
      <CommunicationWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
    </WorkspaceShell>
  );
}
