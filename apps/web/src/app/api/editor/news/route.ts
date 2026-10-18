import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { paginationSchema } from '@/lib/validation';
import { newsDraftSchema } from '@/lib/content/news';
import { NewsArticle } from '@/models';
import { createNewsDraft, editorNewsDto } from '@/services/news-editor';
export const GET = endpoint(async (request, id) => {
  await requireEditor();
  const { page, limit } = paginationSchema.parse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  const [docs, total] = await Promise.all([
    NewsArticle.find()
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    NewsArticle.countDocuments(),
  ]);
  return success({ items: docs.map(editorNewsDto), page, limit, total }, id);
});
export const POST = endpoint(async (request, id) => {
  const actor = await requireEditor();
  const data = await body(request, newsDraftSchema, 65536);
  await rateLimit(request, 'editor-news', 60, actor._id.toString());
  return success(await createNewsDraft(data), id, 201);
});
