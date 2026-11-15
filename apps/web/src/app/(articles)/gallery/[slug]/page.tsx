import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getGalleryAlbum } from '@/repositories/gallery';
import { GalleryGrid } from '@/components/sections/gallery-grid';
import { ReactiveCollection } from '@/components/sections/reactive-collection';
import { Breadcrumbs, Pagination } from '@/components/ui/primitives';
import { galleryCategories, galleryQuerySchema } from '@/lib/content/gallery';
import { newsDate, slugSchema } from '@/lib/content/news';
import { pageMetadata } from '@/lib/seo';
type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
async function album(slug: string) {
  return slugSchema.safeParse(slug).success ? getGalleryAlbum(slug) : null;
}
export async function generateMetadata({ params }: Props) {
  const item = await album((await params).slug);
  if (!item) notFound();
  return pageMetadata(
    item.title,
    item.description || `Approved photographs from ${item.title}.`,
    `/gallery/${item.slug}`,
  );
}
export default async function GalleryAlbumPage({ params, searchParams }: Props) {
  const item = await album((await params).slug);
  if (!item) notFound();
  const parsed = galleryQuerySchema.safeParse(await searchParams);
  const query = parsed.success ? parsed.data : galleryQuerySchema.parse({});
  const pages = Math.max(1, Math.ceil(item.photos.length / query.limit));
  const page = Math.min(query.page, pages);
  const photos = item.photos.slice((page - 1) * query.limit, page * query.limit);
  return (
    <div className="shell page-content gallery-album--premium">
      <Breadcrumbs items={[{ label: 'Gallery', href: '/gallery' }, { label: item.title }]} />
      <ReactiveCollection
        summary={`${item.photos.length} photographs in ${item.title}`}
        paginationFocusTargetId="album-grid-start"
        paginationScrollBehavior="smooth"
      >
        <header id="album-grid-start" tabIndex={-1} className="gallery-album-heading">
          <p className="eyebrow">{galleryCategories[item.category]}</p>
          <h1>{item.title}</h1>
          {item.description && <p className="lead">{item.description}</p>}
          {item.date && <time dateTime={item.date}>{newsDate(item.date)}</time>}
        </header>
        <GalleryGrid key={page} photos={photos} />
        {pages > 1 && (
          <Pagination
            page={page}
            pages={pages}
            href={(value) => `/gallery/${item.slug}?page=${value}&limit=${query.limit}`}
          />
        )}
        <Link href="/gallery" className="text-link">
          ← All photographs & albums
        </Link>
      </ReactiveCollection>
    </div>
  );
}
