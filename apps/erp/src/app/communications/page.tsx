import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { CommunicationWorkspace } from '@/components/communication-workspace';
export default async function Communications() {
  const me = await moduleSession(['notice.read']);
  return (
    <WorkspaceShell
      me={me}
      title="Communications"
      eyebrow="COLLEGE COMMUNICATIONS"
      guide="Read official college notices, announcements, and track support requests."
    >
      <CommunicationWorkspace roles={me.roles} csrf={me.csrf} actions={me.actions} userId={me.id} />
    </WorkspaceShell>
  );
}
