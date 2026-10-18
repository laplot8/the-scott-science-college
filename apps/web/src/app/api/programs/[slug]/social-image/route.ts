import { getApprovedProgram } from '@/repositories/programs';
import { renderProgramImage } from '@/lib/seo/program-image';
import { endpoint } from '@/lib/http';
import { AppError } from '@/lib/errors';
export const GET = endpoint(async (request) => {
  const slug = new URL(request.url).pathname.split('/').at(-2) ?? '';
  const item = await getApprovedProgram(slug);
  if (!item) throw new AppError('NOT_FOUND', 404, 'Program not found.');
  const response = renderProgramImage(item);
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  return response;
});
