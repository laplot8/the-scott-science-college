import { currentEditor } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import { LegalDesk } from '@/components/sections/legal-desk';
import { Breadcrumbs } from '@/components/ui/primitives';
export const metadata = { title: 'Privacy policy review', robots: { index: false, follow: false } };
export default async function PrivacyDesk() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'Privacy policy' }]} />
      <h1>Privacy policy review.</h1>
      <LegalDesk role={actor.role} />
    </div>
  );
}
