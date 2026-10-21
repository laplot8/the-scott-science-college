import { pageSession } from '@/server/identity/page-guard';
import { SessionNavigation } from '@/components/identity-forms';
import { AssistantWorkspace } from '@/components/assistant-workspace';
export default async function Assistant() {
  const me = await pageSession();
  return (
    <section className="panel wide">
      <p className="eyebrow">PRIVATE SYNTHETIC READ ASSISTANT</p>
      <h1>ERP assistant</h1>
      <SessionNavigation me={me} />
      <AssistantWorkspace csrf={me.csrf} />
    </section>
  );
}
