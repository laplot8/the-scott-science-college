import { currentEditor } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import { WebsiteDesk } from '@/components/sections/website-desk';
import { Breadcrumbs } from '@/components/ui/primitives';
export const metadata = { title: 'Public announcements', robots: { index: false, follow: false } };
export default async function Notices() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'Announcements' }]} />
      <h1>Public announcements.</h1>
      <p>
        Approved released announcements appear in the public website banner. Drafts and expired
        records are withheld.
      </p>
      <WebsiteDesk kind="notices" role={actor.role} />
    </div>
  );
}
