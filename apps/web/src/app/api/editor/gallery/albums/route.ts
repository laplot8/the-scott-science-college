import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { paginationSchema } from '@/lib/validation';
import { galleryAlbumDraftSchema } from '@/lib/content/gallery';
import { GalleryAlbum } from '@/models';
import { createAlbum, editorAlbumDto } from '@/services/gallery-editor';
export const GET = endpoint(async (request, id) => {
  await requireEditor();
  const { page, limit } = paginationSchema.parse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  const [docs, total] = await Promise.all([
    GalleryAlbum.find()
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    GalleryAlbum.countDocuments(),
  ]);
  return success({ items: docs.map(editorAlbumDto), page, limit, total }, id);
});
export const POST = endpoint(async (request, id) => {
  const actor = await requireEditor();
  const data = await body(request, galleryAlbumDraftSchema);
  await rateLimit(request, 'editor-gallery', 60, actor._id.toString());
  return success(await createAlbum(data), id, 201);
});
