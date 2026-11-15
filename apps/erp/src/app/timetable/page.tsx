import { moduleSession } from '@/server/identity/page-guard';
import { localDate } from '@/server/identity/policy';
import { WorkspaceShell } from '@/components/workspace-shell';
import { SchedulingWorkspace } from '@/components/scheduling-workspace';
import { AcademicWorkspaceFrame } from '@/components/academic-workspace-frame';
import '../academic-premium.css';
export default async function Timetable() {
  const me = await moduleSession(['schedule.read']);
  return (
    <WorkspaceShell
      me={me}
      title="Class timetable"
      eyebrow="CLASS TIMETABLES & SCHEDULE"
      guide="View published weekly schedules, room allocations, and period timings."
    >
      <AcademicWorkspaceFrame actions={me.actions} current="/timetable">
        <SchedulingWorkspace
          csrf={me.csrf}
          manage={me.actions.includes('schedule.manage')}
          publish={me.actions.includes('schedule.publish')}
          availability={me.actions.includes('schedule.availability')}
          studying={
            me.roles.includes('Student') &&
            !me.actions.includes('learning.write') &&
            !me.actions.includes('schedule.manage')
          }
          today={localDate()}
        />
      </AcademicWorkspaceFrame>
    </WorkspaceShell>
  );
}
