import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { LearningWorkspace } from '@/components/learning-workspace';
import '../academic-premium.css';
export default async function Learning() {
  const me = await moduleSession(['learning.read', 'learning.monitor']);
  return (
    <WorkspaceShell me={me} title="Diary, homework and materials">
      <div className="academic-premium">
        <LearningWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
      </div>
    </WorkspaceShell>
  );
}
