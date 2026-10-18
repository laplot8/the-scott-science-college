import { it, expect } from 'vitest';
import { pageMetadata, collectionMetadata } from '@/lib/seo';
import { historicRedirects } from '@/lib/seo/redirects';
it('search/filter/pagination variants canonicalize to the collection and stay noindex', () => {
  const base = pageMetadata('News', 'Verified published college news.', '/news');
  for (const query of [{ q: 'science' }, { page: '2' }, { unknown: 'literal' }]) {
    const metadata = collectionMetadata(base, query);
    expect(metadata.alternates?.canonical).toBe('/news');
    expect(metadata.robots).toEqual({ index: false, follow: true });
  }
  expect(collectionMetadata(base, {})).toBe(base);
});
it('legacy mapping is exact, has no loops and does not redirect unsupported examination results', () => {
  expect(new Set(historicRedirects.map(([source]) => source)).size).toBe(historicRedirects.length);
  expect(historicRedirects.some(([source]) => String(source) === '/index/result')).toBe(false);
  for (const [source, destination] of historicRedirects) {
    expect(String(source)).not.toBe(String(destination));
    expect(destination).not.toContain(':');
  }
});
