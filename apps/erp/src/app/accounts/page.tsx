import { AccountManager } from '@/components/identity-forms';
import { pageSession } from '@/server/identity/page-guard';
import { redirect } from 'next/navigation';
export default async function Accounts() {
  const me = await pageSession();
  if (!me.actions.includes('identity.manage')) redirect('/forbidden');
  return (
    <section className="panel wide">
      <h1>Manage synthetic accounts</h1>
      <AccountManager me={me} />
    </section>
  );
}
