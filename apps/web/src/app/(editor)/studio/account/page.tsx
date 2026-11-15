import { currentEditor } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import { AccountPassword } from '@/components/sections/account-password';
import { AccountMfa } from '@/components/sections/account-mfa';
import { Breadcrumbs } from '@/components/ui/primitives';
export const metadata = {
  title: 'Website editor account',
  robots: { index: false, follow: false },
};
export default async function Account() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'My account' }]} />
      <h1>Your website account.</h1>
      <p>
        {actor.displayName} · {actor.websiteRole}. Changing your password expires all editorial
        sessions. No public registration or ERP account is created.
      </p>
      <AccountPassword />
      <AccountMfa initialMfaEnabled={actor.mfaEnabled} />
    </div>
  );
}
