import { pageSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { AssistantWorkspace } from '@/components/assistant-workspace';
export default async function Assistant() {
  const me = await pageSession();
  if (me.roles.includes('Principal'))
    return (
      <WorkspaceShell me={me} title="ERP assistant">
        <p>The assistant is unavailable in the Principal workspace.</p>
      </WorkspaceShell>
    );
  return (
    <WorkspaceShell
      me={me}
      title="ERP assistant"
      eyebrow="COLLEGE ERP ASSISTANT"
      guide="Ask questions in natural language to quickly find your academic and administrative records."
    >
      <AssistantWorkspace csrf={me.csrf} />
    </WorkspaceShell>
  );
}
