import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { ReportWorkspace } from '@/components/report-workspace';
export default async function Reports() {
  const me = await moduleSession(['report.read']);
  return (
    <WorkspaceShell
      me={me}
      title="Reports"
      eyebrow="ACADEMIC & INSTITUTIONAL REPORTS"
      guide="Generate and download student performance sheets and parent-teacher meeting reports."
    >
      <ReportWorkspace csrf={me.csrf} student={me.roles.includes('Student')} />
    </WorkspaceShell>
  );
}
