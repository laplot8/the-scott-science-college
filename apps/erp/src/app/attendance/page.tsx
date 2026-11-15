import { staffSelfService } from '@/components/staff-presentation';
import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { AttendanceWorkspace } from '@/components/attendance-workspace';
import { localDate } from '@/server/identity/policy';
import '../academic-premium.css';
export default async function Attendance() {
  const me = await moduleSession(['attendance.read']);
  const staffView = me.roles.includes('Staff') && staffSelfService(me.actions, 'attendance');
  return (
    <WorkspaceShell
      me={me}
      title={staffView ? 'My attendance and leave' : 'Attendance and leave'}
      eyebrow="ATTENDANCE & LEAVE RECORDS"
      guide="View and record attendance for classes and staff, or submit and review leave requests."
    >
      <div className="academic-premium attendance-premium">
        <AttendanceWorkspace
          staffPresentation={staffView}
          studentPerspective={
            me.roles.includes('Student') &&
            !me.actions.some(
              (action) => action === 'attendance.take' || action === 'attendance.monitor',
            )
          }
          today={localDate()}
          csrf={me.csrf}
          actions={me.actions}
          userId={me.id}
        />
      </div>
    </WorkspaceShell>
  );
}
