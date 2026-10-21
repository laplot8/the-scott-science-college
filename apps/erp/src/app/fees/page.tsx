import { moduleSession } from '@/server/identity/page-guard';
import { SessionNavigation } from '@/components/identity-forms';
import { FeeWorkspace } from '@/components/fee-workspace';
export default async function Fees() {
  const me = await moduleSession(['fees.read']);
  return (
    <section className="panel wide">
      <p className="eyebrow">SYNTHETIC LOCAL FINANCE</p>
      <h1>Fees and student accounts</h1>
      <SessionNavigation me={me} />
      <p>
        Exact PKR accounting with independent approval and retained receipts. Institutional fee
        rules remain PolicyPending; live finance is disabled.
      </p>
      <FeeWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
    </section>
  );
}
