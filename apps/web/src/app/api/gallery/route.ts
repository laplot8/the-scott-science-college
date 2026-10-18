import { endpoint, success } from '@/lib/http';
import { galleryQuerySchema } from '@/lib/content/gallery';
import { getGalleryHub } from '@/repositories/gallery';
export const GET = endpoint(async (request, id) =>
  success(
    await getGalleryHub(
      galleryQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams)),
    ),
    id,
  ),
);
