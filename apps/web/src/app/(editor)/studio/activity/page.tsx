import { currentEditor } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import { ActivityDesk } from '@/components/sections/activity-desk';
import { Breadcrumbs } from '@/components/ui/primitives';
export const metadata = { title: 'Website change audit', robots: { index: false, follow: false } };
export default async function Activity() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'Activity' }]} />
      <h1>Website change audit.</h1>
      {actor.role === 'Admin' ? (
        <ActivityDesk />
      ) : (
        <p>WebsiteAdmin access is required to view the full activity audit.</p>
      )}
    </div>
  );
}
