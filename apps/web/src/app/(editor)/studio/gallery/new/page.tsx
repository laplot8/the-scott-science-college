import { redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { GalleryAlbumEditor } from '@/components/sections/gallery-editor';
import { Breadcrumbs } from '@/components/ui/primitives';
export const metadata = { title: 'Create gallery album', robots: { index: false, follow: false } };
export default async function CreateGalleryAlbum() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  return (
    <div className="shell page-content">
      <Breadcrumbs
        items={[{ label: 'Gallery desk', href: '/studio/gallery' }, { label: 'Create album' }]}
      />
      <p className="eyebrow">Gallery desk</p>
      <h1>Create an album.</h1>
      <GalleryAlbumEditor initial={null} role={actor.role} />
    </div>
  );
}
