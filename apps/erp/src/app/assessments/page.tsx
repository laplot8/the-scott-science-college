import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { AssessmentWorkspace } from '@/components/assessment-workspace';
import { AcademicWorkspaceFrame } from '@/components/academic-workspace-frame';
import '../academic-premium.css';
export default async function Assessments() {
  const me = await moduleSession(['assessment.read', 'assessment.monitor']);
  return (
    <WorkspaceShell
      me={me}
      title="Tests, examinations and results"
      eyebrow="ACADEMIC ASSESSMENTS & EXAMS"
      guide="Record test marks, view published results, and manage exam grading schemes."
    >
      <AcademicWorkspaceFrame actions={me.actions} current="/assessments">
        <AssessmentWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
      </AcademicWorkspaceFrame>
    </WorkspaceShell>
  );
}
