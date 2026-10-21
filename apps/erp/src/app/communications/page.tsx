import { moduleSession } from '@/server/identity/page-guard';
import { SessionNavigation } from '@/components/identity-forms';
import { CommunicationWorkspace } from '@/components/communication-workspace';
export default async function Communications() {
  const me = await moduleSession(['notice.read']);
  return (
    <section className="panel wide">
      <p className="eyebrow">SYNTHETIC PRIVATE COMMUNICATIONS</p>
      <h1>Notices, notifications and support</h1>
      <SessionNavigation me={me} />
      <CommunicationWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
    </section>
  );
}
