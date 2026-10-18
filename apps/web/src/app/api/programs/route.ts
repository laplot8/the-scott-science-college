import { endpoint, success } from '@/lib/http';
import { programQuerySchema } from '@/lib/content/programs';
import { getProgramHub } from '@/repositories/programs';
import { briefProgramDescription } from '@/lib/content/program-presentation';
export const GET = endpoint(async (request, id) => {
  const data = await getProgramHub(
    programQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams)),
  );
  return success(
    {
      ...data,
      items: data.items.map((item) => ({
        title: item.title,
        slug: item.slug,
        category: item.category,
        summary: briefProgramDescription(item),
      })),
    },
    id,
  );
});
