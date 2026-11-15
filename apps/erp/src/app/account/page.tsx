import { AccountSecurity } from '@/components/identity-forms';
import { pageSession } from '@/server/identity/page-guard';
export default async function Account({
  searchParams,
}: {
  searchParams?: Promise<{ stepUp?: string }>;
}) {
  const me = await pageSession(false);
  const query = searchParams ? await searchParams : {};
  return <AccountSecurity initial={me} dashboardStepUp={query.stepUp === 'dashboard'} />;
}
