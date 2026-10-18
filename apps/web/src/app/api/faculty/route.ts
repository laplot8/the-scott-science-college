import { endpoint, success } from '@/lib/http';
import { directoryQuerySchema } from '@/lib/content/directory';
import { facultyHub } from '@/repositories/directory';
export const GET = endpoint(async (request, id) =>
  success(
    await facultyHub(
      directoryQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams)),
    ),
    id,
  ),
);
