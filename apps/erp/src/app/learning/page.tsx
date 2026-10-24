import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { LearningWorkspace } from '@/components/learning-workspace';
export default async function Learning() {
  const me = await moduleSession(['learning.read', 'learning.monitor']);
  return (
    <WorkspaceShell
      me={me}
      title="Diary, homework and materials"
      eyebrow="SYNTHETIC LOCAL ACADEMIC WORK"
    >
      <p>
        Assigned teaching, enrolled student work and private attachments. Institutional policy and
        production file scanning remain pending.
      </p>
      <LearningWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
    </WorkspaceShell>
  );
}
