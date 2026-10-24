import { pageSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { AssistantWorkspace } from '@/components/assistant-workspace';
export default async function Assistant() {
  const me = await pageSession();
  return (
    <WorkspaceShell me={me} title="ERP assistant" eyebrow="PRIVATE SYNTHETIC READ ASSISTANT">
      <AssistantWorkspace csrf={me.csrf} />
    </WorkspaceShell>
  );
}
