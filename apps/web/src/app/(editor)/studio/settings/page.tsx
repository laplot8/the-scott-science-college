import { currentEditor } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import { SettingsDesk } from '@/components/sections/settings-desk';
import { Breadcrumbs } from '@/components/ui/primitives';
export const metadata = {
  title: 'Verified website settings',
  robots: { index: false, follow: false },
};
export default async function Settings() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'Settings' }]} />
      <h1>Website settings.</h1>
      <SettingsDesk role={actor.role} />
    </div>
  );
}
