import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { objectIdSchema } from '@/lib/content/news';
import { galleryItemDraftSchema } from '@/lib/content/gallery';
import { createPhoto } from '@/services/gallery-editor';
export const POST = endpoint(async (request, id) => {
  const actor = await requireEditor();
  const albumId = objectIdSchema.parse(new URL(request.url).pathname.split('/').at(-2));
  const data = await body(request, galleryItemDraftSchema);
  await rateLimit(request, 'editor-gallery', 60, actor._id.toString());
  return success(await createPhoto(albumId, data), id, 201);
});
