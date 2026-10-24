import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { AttendanceWorkspace } from '@/components/attendance-workspace';
export default async function Attendance() {
  const me = await moduleSession(['attendance.read']);
  return (
    <WorkspaceShell me={me} title="Attendance and leave" eyebrow="SYNTHETIC LOCAL ATTENDANCE">
      <p>
        Source-backed dated rosters, explicit review and retained corrections. Local demonstration
        policies only; external messaging and financial effects stay disabled.
      </p>
      <AttendanceWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
    </WorkspaceShell>
  );
}
