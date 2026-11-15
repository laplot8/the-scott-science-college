import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { LearningWorkspace } from '@/components/learning-workspace';
import { AcademicWorkspaceFrame } from '@/components/academic-workspace-frame';
import '../academic-premium.css';
export default async function Learning() {
  const me = await moduleSession(['learning.read', 'learning.monitor']);
  return (
    <WorkspaceShell
      me={me}
      title="Diary, homework and materials"
      eyebrow="CLASS DIARY & HOMEWORK"
      guide="View daily class diaries, homework assignments, and manage student submissions."
    >
      <AcademicWorkspaceFrame actions={me.actions} current="/learning">
        <LearningWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
      </AcademicWorkspaceFrame>
    </WorkspaceShell>
  );
}
