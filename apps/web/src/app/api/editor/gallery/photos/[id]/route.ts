import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { objectIdSchema, archiveSchema } from '@/lib/content/news';
import { galleryItemMutationSchema } from '@/lib/content/gallery';
import { updatePhoto, archiveGallery } from '@/services/gallery-editor';
const photoId = (request: Request) =>
  objectIdSchema.parse(new URL(request.url).pathname.split('/').at(-1));
export const PATCH = endpoint(async (request, id) => {
  const actor = await requireEditor();
  const data = await body(request, galleryItemMutationSchema);
  await rateLimit(request, 'editor-gallery', 60, actor._id.toString());
  return success(await updatePhoto(photoId(request), data, actor), id);
});
export const DELETE = endpoint(async (request, id) => {
  const actor = await requireEditor();
  const data = await body(request, archiveSchema);
  await rateLimit(request, 'editor-gallery', 60, actor._id.toString());
  return success(await archiveGallery('photo', photoId(request), data.version), id);
});
