import { endpoint, success } from '@/lib/http';
import { directoryQuerySchema } from '@/lib/content/directory';
import { careersHub } from '@/repositories/directory';
export const GET = endpoint(async (request, id) =>
  success(
    await careersHub(
      directoryQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams)),
    ),
    id,
  ),
);
