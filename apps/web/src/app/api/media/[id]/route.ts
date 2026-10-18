import { NextResponse } from 'next/server';
import { endpoint } from '@/lib/http';
import { objectIdSchema } from '@/lib/content/news';
import { connectDb } from '@/lib/db/connection';
import { approvedMediaFile } from '@/repositories/media';
import { AppError } from '@/lib/errors';
export const GET = endpoint(async (request) => {
  await connectDb();
  const id = objectIdSchema.parse(new URL(request.url).pathname.split('/').at(-1));
  const file = await approvedMediaFile(id);
  if (!file) throw new AppError('NOT_FOUND', 404, 'This media is not available.');
  const extension = file.record.filename!.split('.').at(-1)!;
  const types: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    avif: 'image/avif',
    mp4: 'video/mp4',
    webm: 'video/webm',
    vtt: 'text/vtt; charset=utf-8',
  };
  const headers = {
    'Content-Type': types[extension],
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': `inline; filename="${file.record.filename}"`,
    'Accept-Ranges': 'bytes',
  };
  const range = request.headers.get('range');
  if (range) {
    const match = /^bytes=(\d+)-(\d*)$/.exec(range);
    const start = match ? Number(match[1]) : -1;
    const end = match?.[2]
      ? Math.min(Number(match[2]), file.bytes.length - 1)
      : file.bytes.length - 1;
    if (start < 0 || start >= file.bytes.length || end < start)
      return new NextResponse(null, {
        status: 416,
        headers: { ...headers, 'Content-Range': `bytes */${file.bytes.length}` },
      });
    return new NextResponse(new Uint8Array(file.bytes.subarray(start, end + 1)), {
      status: 206,
      headers: {
        ...headers,
        'Content-Range': `bytes ${start}-${end}/${file.bytes.length}`,
        'Content-Length': String(end - start + 1),
      },
    });
  }
  return new NextResponse(new Uint8Array(file.bytes), {
    headers: { ...headers, 'Content-Length': String(file.bytes.length) },
  });
});
