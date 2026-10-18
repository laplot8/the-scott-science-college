import { notFound, redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { objectIdSchema } from '@/lib/content/news';
import { paginationSchema } from '@/lib/validation';
import { GalleryAlbum, GalleryItem } from '@/models';
import { editorAlbumDto, editorPhotoDto } from '@/services/gallery-editor';
import { newsEditorOptions } from '@/repositories/news-editor';
import { GalleryAlbumEditor, GalleryPhotoEditor } from '@/components/sections/gallery-editor';
import { Breadcrumbs, Pagination } from '@/components/ui/primitives';
export const metadata = { title: 'Edit gallery album', robots: { index: false, follow: false } };
export default async function EditAlbum({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  const id = (await params).id;
  if (!objectIdSchema.safeParse(id).success) notFound();
  const album = await GalleryAlbum.findById(id);
  if (!album) notFound();
  const parsed = paginationSchema.safeParse(await searchParams);
  const query = parsed.success ? parsed.data : { page: 1, limit: 20 };
  const total = await GalleryItem.countDocuments({ albumId: album._id });
  const pages = Math.max(1, Math.ceil(total / query.limit));
  const page = Math.min(query.page, pages);
  const [photos, options] = await Promise.all([
    GalleryItem.find({ albumId: album._id })
      .sort({ sortOrder: 1, _id: 1 })
      .skip((page - 1) * query.limit)
      .limit(query.limit),
    newsEditorOptions(),
  ]);
  return (
    <div className="shell page-content">
      <Breadcrumbs
        items={[{ label: 'Gallery desk', href: '/studio/gallery' }, { label: 'Edit album' }]}
      />
      <p className="eyebrow">Gallery desk</p>
      <h1>Edit album.</h1>
      <GalleryAlbumEditor key={id} initial={editorAlbumDto(album)} role={actor.role} />
      <section className="gallery-photo-editors">
        <h2>Photographs & captions</h2>
        {!options.images.length && (
          <p>
            No approved local photographs are available yet. Photo imports and rights/consent
            approval must be completed before selection; uploads are still disabled.
          </p>
        )}
        <GalleryPhotoEditor initial={null} albumId={id} role={actor.role} images={options.images} />
        {photos.map((photo) => (
          <GalleryPhotoEditor
            key={photo._id.toString()}
            initial={editorPhotoDto(photo)}
            albumId={id}
            role={actor.role}
            images={options.images}
          />
        ))}
        {pages > 1 && (
          <Pagination
            page={page}
            pages={pages}
            href={(value) => `/studio/gallery/${id}?page=${value}&limit=${query.limit}`}
          />
        )}
      </section>
    </div>
  );
}
