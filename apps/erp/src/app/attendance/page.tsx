import { staffSelfService } from '@/components/staff-presentation';
import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { AttendanceWorkspace } from '@/components/attendance-workspace';
export default async function Attendance() {
  const me = await moduleSession(['attendance.read']);
  const staffView = me.roles.includes('Staff') && staffSelfService(me.actions, 'attendance');
  return (
    <WorkspaceShell
      me={me}
      title={staffView ? 'My attendance and leave' : 'Attendance and leave'}
      eyebrow="SYNTHETIC LOCAL ATTENDANCE"
    >
      <p>
        Source-backed dated rosters, explicit review and retained corrections. Local demonstration
        policies only; external messaging and financial effects stay disabled.
      </p>
      <AttendanceWorkspace
        staffPresentation={staffView}
        csrf={me.csrf}
        actions={me.actions}
        userId={me.id}
      />
    </WorkspaceShell>
  );
}
