import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { AssessmentWorkspace } from '@/components/assessment-workspace';
export default async function Assessments() {
  const me = await moduleSession(['assessment.read', 'assessment.monitor']);
  return (
    <WorkspaceShell
      me={me}
      title="Tests, examinations and results"
      eyebrow="SYNTHETIC LOCAL ASSESSMENTS"
    >
      <p>
        Recorded source marks, independent review and retained publication history. Live
        grading/academic authority remains pending college approval.
      </p>
      <AssessmentWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
    </WorkspaceShell>
  );
}
