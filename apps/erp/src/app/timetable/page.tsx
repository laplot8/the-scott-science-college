import { moduleSession } from '@/server/identity/page-guard';
import { localDate } from '@/server/identity/policy';
import { WorkspaceShell } from '@/components/workspace-shell';
import { SchedulingWorkspace } from '@/components/scheduling-workspace';
export default async function Timetable() {
  const me = await moduleSession(['schedule.read']);
  return (
    <WorkspaceShell me={me} title="Class timetable" eyebrow="SYNTHETIC LOCAL SCHEDULING">
      <div className="no-print">
        <p>
          Explicit local calendar and synthetic eligibility only. Published lessons preserve
          history; no live college policy is implied.
        </p>
      </div>
      <SchedulingWorkspace
        csrf={me.csrf}
        manage={me.actions.includes('schedule.manage')}
        publish={me.actions.includes('schedule.publish')}
        availability={me.actions.includes('schedule.availability')}
        teaching={me.actions.includes('learning.write')}
        studying={
          me.roles.includes('Student') &&
          !me.actions.includes('learning.write') &&
          !me.actions.includes('schedule.manage')
        }
        today={localDate()}
      />
    </WorkspaceShell>
  );
}
