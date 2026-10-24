import { AccountSecurity } from '@/components/identity-forms';
import { pageSession } from '@/server/identity/page-guard';
export default async function Account() {
  const me = await pageSession(false);
  return <AccountSecurity initial={me} />;
}
