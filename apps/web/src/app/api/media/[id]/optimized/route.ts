import { NextResponse } from 'next/server';
import { endpoint } from '@/lib/http';
import { connectDb } from '@/lib/db/connection';
import { objectIdSchema } from '@/lib/content/news';
import { approvedOptimizedImage } from '@/lib/media/optimized';
import { AppError } from '@/lib/errors';
export const GET = endpoint(async (request) => {
  const url = new URL(request.url);
  const id = objectIdSchema.parse(url.pathname.split('/').at(-2));
  if (
    url.searchParams.getAll('w').length !== 1 ||
    url.searchParams.getAll('q').length !== 1 ||
    url.searchParams.get('q') !== '75'
  )
    throw new AppError('VALIDATION_ERROR', 400, 'Unsupported image parameters.');
  await connectDb();
  const image = await approvedOptimizedImage(id, Number(url.searchParams.get('w')));
  return new NextResponse(new Uint8Array(image.bytes), {
    headers: {
      'Content-Type': 'image/webp',
      'Content-Length': String(image.bytes.length),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline; filename="college-image.webp"',
      'X-Scott-Image-Cache': image.cache,
    },
  });
});
