import { expect, it } from 'vitest';
import collegeImageLoader from '@/lib/media/image-loader';
it('preserves the code-owned typographic preview without using the disabled legacy optimizer', () => {
  expect(collegeImageLoader({ src: '/opengraph-image', width: 640 })).toBe(
    '/opengraph-image?w=640',
  );
});
it('uses a fresh direct URL for approved media, distinct from old public-cache keys', () => {
  expect(collegeImageLoader({ src: '/api/media/1234567890abcdef12345678', width: 750 })).toBe(
    '/api/media/1234567890abcdef12345678/optimized?w=750&q=75',
  );
});
it('never turns an unrecognized image source into an external browser fetch', () => {
  const result = collegeImageLoader({ src: 'https://example.test/image.png', width: 640 });
  expect(result.startsWith('/_next/image?')).toBe(true);
});
