import { body, endpoint, success, requireOrigin } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { archiveSchema, newsMutationSchema, objectIdSchema } from '@/lib/content/news';
import { NewsArticle } from '@/models';
import { AppError } from '@/lib/errors';
import { editorNewsDto, mutateNews, archiveNews } from '@/services/news-editor';
const articleId = (request: Request) =>
  objectIdSchema.parse(new URL(request.url).pathname.split('/').at(-1));
export const GET = endpoint(async (request, id) => {
  await requireEditor();
  const doc = await NewsArticle.findById(articleId(request));
  if (!doc) throw new AppError('NOT_FOUND', 404, 'This article could not be found.');
  return success(editorNewsDto(doc), id);
});
export const PATCH = endpoint(async (request, id) => {
  const actor = await requireEditor();
  const data = await body(request, newsMutationSchema, 65536);
  await rateLimit(request, 'editor-news', 60, actor._id.toString());
  return success(await mutateNews(articleId(request), data, actor), id);
});
export const DELETE = endpoint(async (request, id) => {
  const actor = await requireEditor();
  requireOrigin(request);
  const data = await body(request, archiveSchema);
  await rateLimit(request, 'editor-news', 60, actor._id.toString());
  // Deletion is reversible archival; the college's content is retained.
  return success(await archiveNews(articleId(request), data.version), id);
});
