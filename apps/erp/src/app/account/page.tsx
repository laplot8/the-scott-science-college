import { AccountSecurity } from '@/components/identity-forms';
import { pageSession } from '@/server/identity/page-guard';
export default async function Account() {
  const me = await pageSession(false);
  return (
    <section className="panel">
      <p className="eyebrow">PRIVATE ACCOUNT</p>
      <h1>Account & security</h1>
      <AccountSecurity initial={me} />
    </section>
  );
}
