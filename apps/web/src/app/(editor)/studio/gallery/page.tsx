import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { GalleryAlbum } from '@/models';
import { pageMetadata } from '@/lib/seo';
import { paginationSchema } from '@/lib/validation';
import { Breadcrumbs, Badge, EmptyState, Pagination } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
export const metadata = {
  ...pageMetadata('Gallery editorial desk', 'Secured gallery editorial tools.', '/studio/gallery'),
  robots: { index: false, follow: false },
};
export default async function GalleryDesk({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  const parsed = paginationSchema.safeParse(await searchParams);
  const query = parsed.success ? parsed.data : { page: 1, limit: 20 };
  const total = await GalleryAlbum.countDocuments();
  const pages = Math.max(1, Math.ceil(total / query.limit));
  const page = Math.min(query.page, pages);
  const records = await GalleryAlbum.find()
    .select('title slug state developmentOnly')
    .sort({ updatedAt: -1, _id: -1 })
    .skip((page - 1) * query.limit)
    .limit(query.limit);
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'Gallery desk' }]} />
      <p className="eyebrow">Website editorial tools</p>
      <h1>Gallery desk.</h1>
      <p>
        Curate approved photographs, captions and events. Public albums need both content approval
        and photo permissions.
      </p>
      <div className="editor-actions">
        <Button asChild>
          <Link href="/studio/gallery/new">Create album</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/gallery">View public gallery</Link>
        </Button>
      </div>
      {records.length ? (
        <div className="news-desk-list">
          {records.map((record) => (
            <article key={record._id.toString()}>
              <div>
                <h2>
                  <Link href={`/studio/gallery/${record._id}`}>{record.title}</Link>
                </h2>
                <p>/gallery/{record.slug}</p>
              </div>
              <div>
                <Badge>{record.state}</Badge>
                {record.developmentOnly && <span>Development only</span>}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState title="No albums yet.">
          Create a draft to start. Photos are not published automatically.
        </EmptyState>
      )}
      {pages > 1 && (
        <Pagination
          page={page}
          pages={pages}
          href={(value) => `/studio/gallery?page=${value}&limit=${query.limit}`}
        />
      )}
    </div>
  );
}
