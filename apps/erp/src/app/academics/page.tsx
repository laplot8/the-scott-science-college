import { AcademicOverview, academicReadActions } from '@/components/academic-workspace-frame';
import { WorkspaceShell } from '@/components/workspace-shell';
import { moduleSession } from '@/server/identity/page-guard';
import '../academic-premium.css';

export default async function Academics() {
  const me = await moduleSession(academicReadActions);
  return (
    <WorkspaceShell
      me={me}
      title="Academics"
      guide="Overview of academic programs, subject allocations, and curriculum schedules."
    >
      <div className="academic-premium">
        <AcademicOverview actions={me.actions} />
      </div>
    </WorkspaceShell>
  );
}
