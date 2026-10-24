import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { ReportWorkspace } from '@/components/report-workspace';
export default async function Reports() {
  const me = await moduleSession(['report.read']);
  return (
    <WorkspaceShell me={me} title="Academic reports and PTM" eyebrow="PRIVATE SYNTHETIC REPORTS">
      <ReportWorkspace csrf={me.csrf} />
    </WorkspaceShell>
  );
}
