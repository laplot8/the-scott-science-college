import { moduleSession } from '@/server/identity/page-guard';
import { localDate } from '@/server/identity/policy';
import { SessionNavigation } from '@/components/identity-forms';
import { SchedulingWorkspace } from '@/components/scheduling-workspace';
export default async function Timetable() {
  const me = await moduleSession(['schedule.read']);
  return (
    <section className="panel wide">
      <p className="eyebrow no-print">SYNTHETIC LOCAL SCHEDULING</p>
      <h1>Class timetable</h1>
      <div className="no-print">
        <SessionNavigation me={me} />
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
        today={localDate()}
      />
    </section>
  );
}
