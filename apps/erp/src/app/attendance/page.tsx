import { moduleSession } from '@/server/identity/page-guard';
import { SessionNavigation } from '@/components/identity-forms';
import { AttendanceWorkspace } from '@/components/attendance-workspace';
export default async function Attendance() {
  const me = await moduleSession(['attendance.read']);
  return (
    <section className="panel wide">
      <p className="eyebrow">SYNTHETIC LOCAL ATTENDANCE</p>
      <h1>Attendance and leave</h1>
      <SessionNavigation me={me} />
      <p>
        Source-backed dated rosters, explicit review and retained corrections. Local demonstration
        policies only; external messaging and financial effects stay disabled.
      </p>
      <AttendanceWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
    </section>
  );
}
