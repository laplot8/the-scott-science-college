import { currentEditor } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import { LegalDesk } from '@/components/sections/legal-desk';
import { Breadcrumbs } from '@/components/ui/primitives';
export const metadata = { title: 'Terms of use review', robots: { index: false, follow: false } };
export default async function TermsDesk() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'Terms of use' }]} />
      <h1>Terms of use review.</h1>
      <LegalDesk kind="terms" role={actor.role} />
    </div>
  );
}
