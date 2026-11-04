import { staffSelfService } from '@/components/staff-presentation';
import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { CommunicationWorkspace } from '@/components/communication-workspace';
export default async function Communications() {
  const me = await moduleSession(['notice.read']);
  const staffView = me.roles.includes('Staff') && staffSelfService(me.actions, 'messages');
  return (
    <WorkspaceShell
      me={me}
      title={staffView ? 'Messages and support' : 'Notices, notifications and support'}
      eyebrow="SYNTHETIC PRIVATE COMMUNICATIONS"
    >
      <CommunicationWorkspace
        staffPresentation={staffView}
        csrf={me.csrf}
        actions={me.actions}
        userId={me.id}
      />
    </WorkspaceShell>
  );
}
