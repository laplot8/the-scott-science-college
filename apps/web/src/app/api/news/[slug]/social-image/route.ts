import { endpoint } from '@/lib/http';
import { AppError } from '@/lib/errors';
import { getNewsArticle } from '@/repositories/news';
import { renderArticleImage } from '@/lib/seo/article-image';
export const GET = endpoint(async (request) => {
  const slug = new URL(request.url).pathname.split('/').at(-2) ?? '';
  const item = await getNewsArticle(slug);
  if (!item) throw new AppError('NOT_FOUND', 404, 'This article image is not available.');
  const image = renderArticleImage(item);
  image.headers.set('Cache-Control', 'no-store');
  return image;
});
