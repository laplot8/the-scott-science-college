import { pageSession } from '@/server/identity/page-guard';
import { SessionNavigation } from '@/components/identity-forms';
import { ActionWorkspace } from '@/components/action-workspace';
export default async function Actions() {
  const me = await pageSession();
  return (
    <section className="panel wide">
      <p className="eyebrow">PRIVATE SYNTHETIC GUARDED ACTIONS</p>
      <h1>Review and confirm an action</h1>
      <SessionNavigation me={me} />
      <ActionWorkspace csrf={me.csrf} />
    </section>
  );
}
