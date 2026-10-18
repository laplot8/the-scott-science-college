import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { objectIdSchema, archiveSchema } from '@/lib/content/news';
import { galleryAlbumMutationSchema } from '@/lib/content/gallery';
import { GalleryAlbum, GalleryItem } from '@/models';
import { AppError } from '@/lib/errors';
import {
  updateAlbum,
  archiveGallery,
  editorAlbumDto,
  editorPhotoDto,
} from '@/services/gallery-editor';
const albumId = (request: Request) =>
  objectIdSchema.parse(new URL(request.url).pathname.split('/').at(-1));
export const GET = endpoint(async (request, id) => {
  await requireEditor();
  const doc = await GalleryAlbum.findById(albumId(request));
  if (!doc) throw new AppError('NOT_FOUND', 404, 'Album not found.');
  const photos = await GalleryItem.find({ albumId: doc._id })
    .sort({ sortOrder: 1, _id: 1 })
    .limit(1000);
  return success({ album: editorAlbumDto(doc), photos: photos.map(editorPhotoDto) }, id);
});
export const PATCH = endpoint(async (request, id) => {
  const actor = await requireEditor();
  const data = await body(request, galleryAlbumMutationSchema);
  await rateLimit(request, 'editor-gallery', 60, actor._id.toString());
  return success(await updateAlbum(albumId(request), data, actor), id);
});
export const DELETE = endpoint(async (request, id) => {
  const actor = await requireEditor();
  const data = await body(request, archiveSchema);
  await rateLimit(request, 'editor-gallery', 60, actor._id.toString());
  return success(await archiveGallery('album', albumId(request), data.version), id);
});
