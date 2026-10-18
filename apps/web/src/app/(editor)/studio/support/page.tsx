import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { SupportDesk } from '@/components/sections/support-desk';
import { Breadcrumbs } from '@/components/ui/primitives';
export const metadata = {
  title: 'Confidential website support',
  robots: { index: false, follow: false },
};
export default async function Support() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  if (!actor.supportAccess)
    return (
      <div className="shell page-content">
        <h1>Support access is restricted.</h1>
        <p>
          An authorized operator must grant confidential support access to your editorial account.
        </p>
        <Link href="/studio">Return to studio</Link>
      </div>
    );
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'Website support' }]} />
      <h1>Website support tickets.</h1>
      <SupportDesk />
    </div>
  );
}
