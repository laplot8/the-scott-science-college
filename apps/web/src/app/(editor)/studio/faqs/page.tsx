import { currentEditor } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import { WebsiteDesk } from '@/components/sections/website-desk';
import { Breadcrumbs } from '@/components/ui/primitives';
export const metadata = { title: 'FAQ content desk', robots: { index: false, follow: false } };
export default async function FaqDesk() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'FAQs' }]} />
      <h1>FAQ content.</h1>
      <WebsiteDesk kind="faqs" role={actor.role} />
    </div>
  );
}
