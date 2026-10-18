import { describe, it, expect } from 'vitest';
import {
  newsQuerySchema,
  keywordSearch,
  newsHref,
  newsDraftSchema,
  karachiInput,
} from '@/lib/content/news';
import { aboutSettingSchema } from '@/lib/content/about';
describe('editorial input contracts', () => {
  it('rejects query operators, oversized input, unsafe slugs and unbounded pagination', () => {
    for (const params of [
      { q: 'x'.repeat(101) },
      { q: '$' },
      { q: 'word\u0000' },
      { page: 0 },
      { limit: 25 },
      { category: '../studio' },
      { type: 'unknown' },
      { $where: 'true' },
    ])
      expect(newsQuerySchema.safeParse(params).success).toBe(false);
    expect(keywordSearch('"physics" -chemistry $where')).toBe('physics chemistry where');
  });
  it('keeps search and filters in pagination URLs and parses dates with explicit offsets', () => {
    const query = newsQuerySchema.parse({
      q: 'science & discovery',
      category: 'campus',
      type: 'events',
      limit: 2,
    });
    expect(newsHref(query, { page: 3 })).toBe(
      '/news?q=science+%26+discovery&type=events&category=campus&page=3&limit=2',
    );
    expect(karachiInput('2026-10-14T07:30:00Z')).toBe('2026-10-14T12:30');
    expect(
      newsDraftSchema.safeParse({ title: 'Test', slug: 'test', publishedAt: '2026-10-14T12:30:00' })
        .success,
    ).toBe(false);
    expect(
      newsDraftSchema.parse({
        title: 'Test',
        slug: 'test',
        publishedAt: '2026-10-14T12:30:00+05:00',
      }).developmentOnly,
    ).toBe(true);
  });
  it('requires About source evidence and rejects blank titles or speculative future years', () => {
    expect(aboutSettingSchema.safeParse({ story: 'A draft story' }).success).toBe(false);
    expect(
      aboutSettingSchema.safeParse({
        sourceReferences: ['Approval test'],
        values: [{ title: '', description: 'Unknown' }],
      }).success,
    ).toBe(false);
    expect(
      aboutSettingSchema.safeParse({
        sourceReferences: ['Approval test'],
        establishedYear: new Date().getFullYear() + 1,
      }).success,
    ).toBe(false);
  });
});
