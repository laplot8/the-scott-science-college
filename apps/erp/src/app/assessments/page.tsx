import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { AssessmentWorkspace } from '@/components/assessment-workspace';
import '../academic-premium.css';
export default async function Assessments() {
  const me = await moduleSession(['assessment.read', 'assessment.monitor']);
  return (
    <WorkspaceShell me={me} title="Tests, examinations and results">
      <div className="academic-premium">
        <AssessmentWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
      </div>
    </WorkspaceShell>
  );
}
