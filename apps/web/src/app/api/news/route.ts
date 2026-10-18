import { endpoint, success } from '@/lib/http';
import { newsQuerySchema } from '@/lib/content/news';
import { getNewsHub } from '@/repositories/news';
export const GET = endpoint(async (request, id) => {
  const params = new URL(request.url).searchParams;
  const query = newsQuerySchema.parse(Object.fromEntries(params));
  return success(await getNewsHub(query), id);
});
