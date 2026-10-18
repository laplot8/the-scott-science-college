import { currentEditor } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import { InquiryDesk } from '@/components/sections/inquiry-desk';
import { Breadcrumbs } from '@/components/ui/primitives';
export const metadata = {
  title: 'Confidential website inquiries',
  robots: { index: false, follow: false },
};
export default async function Inquiries() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'Inquiries' }]} />
      <h1>Website inquiries.</h1>
      {actor.inquiryAccess ? (
        <InquiryDesk />
      ) : (
        <p>
          Explicit confidential inquiry access is required. WebsiteAdmin role alone does not grant
          it.
        </p>
      )}
    </div>
  );
}
