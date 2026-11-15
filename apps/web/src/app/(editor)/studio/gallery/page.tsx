import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { GalleryAlbum } from '@/models';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { GalleryDeskTable, type GalleryAlbumDto } from '@/components/studio/collection-tables';

export const metadata = {
  ...pageMetadata('Gallery editorial desk', 'Secured gallery editorial tools.', '/studio/gallery'),
  robots: { index: false, follow: false },
};

export default async function GalleryDesk() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');

  const records = (await GalleryAlbum.find()
    .select('title slug state developmentOnly category eventDate updatedAt')
    .sort({ updatedAt: -1, _id: -1 })
    .limit(100)
    .lean()) as Array<{
    _id: unknown;
    title: string;
    slug: string;
    state: string;
    developmentOnly?: boolean;
    category?: string;
    eventDate?: Date | null;
    updatedAt?: Date | null;
  }>;

  const items: GalleryAlbumDto[] = records.map((record) => ({
    id: String(record._id),
    title: record.title,
    slug: record.slug,
    state: record.state,
    developmentOnly: !!record.developmentOnly,
    category: record.category,
    eventDate: record.eventDate ? new Date(record.eventDate).toISOString() : null,
    updatedAt: record.updatedAt ? new Date(record.updatedAt).toISOString() : null,
  }));

  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'Gallery desk' }]} />
      <p className="eyebrow">Website editorial tools</p>
      <h1>Gallery desk.</h1>
      <p>
        Curate approved photographs, captions and events. Public albums need both content approval
        and photo permissions.
      </p>

      <div className="editor-actions" style={{ marginBottom: 24 }}>
        <Button asChild>
          <Link href="/studio/gallery/new">Create album</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/gallery">View public gallery</Link>
        </Button>
      </div>

      <GalleryDeskTable items={items} />
    </div>
  );
}
