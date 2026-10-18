import 'server-only';
import { optimizeImage } from 'next/dist/server/image-optimizer/transform';
import { approvedMediaFile } from '@/repositories/media';
import { AppError } from '@/lib/errors';

export const imageWidths = [
  16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840,
];
// Only derived bytes are cached. Approval, consent and original-byte integrity are rechecked
// on EVERY request before this bounded cache is consulted. Nothing is browser/public cached.
const derivatives = new Map<string, Buffer>();
const pending = new Map<string, Promise<Buffer>>();
let cacheBytes = 0;
const maxBytes = 16 * 1024 * 1024;
export async function approvedOptimizedImage(id: string, width: number) {
  if (!imageWidths.includes(width))
    throw new AppError('VALIDATION_ERROR', 400, 'Unsupported image size.');
  const file = await approvedMediaFile(id);
  if (!file || file.record.mediaKind !== 'image')
    throw new AppError('NOT_FOUND', 404, 'This media is not available.');
  const key = `${file.record.sha256}:${width}:webp:75`;
  const cached = derivatives.get(key);
  if (cached) {
    derivatives.delete(key);
    derivatives.set(key, cached);
    return { bytes: cached, cache: 'HIT' };
  }
  let flight = pending.get(key);
  if (!flight) {
    if (pending.size >= 32)
      throw new AppError('RATE_LIMITED', 429, 'Image processing is busy. Please try again.');
    flight = optimizeImage({
      buffer: file.bytes,
      contentType: 'image/webp',
      quality: 75,
      width,
      concurrency: 2,
      limitInputPixels: 40000000,
      timeoutInSeconds: 7,
    });
    pending.set(key, flight);
  }
  try {
    const bytes = await flight;
    if (!derivatives.has(key) && bytes.length <= maxBytes / 2) {
      while (
        (cacheBytes + bytes.length > maxBytes || derivatives.size >= 128) &&
        derivatives.size
      ) {
        const oldest = derivatives.keys().next().value!;
        cacheBytes -= derivatives.get(oldest)!.length;
        derivatives.delete(oldest);
      }
      derivatives.set(key, bytes);
      cacheBytes += bytes.length;
    }
    return { bytes, cache: 'MISS' };
  } finally {
    if (pending.get(key) === flight) pending.delete(key);
  }
}
