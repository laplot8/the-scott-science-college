import { describe, it, expect } from 'vitest';
import { safeLinkSchema, richContentSchema, richText } from '@/lib/content/rich-content';
import {
  galleryTitleSchema,
  galleryCaptionSchema,
  galleryQuerySchema,
  galleryHref,
} from '@/lib/content/gallery';
describe('strict article and gallery contracts', () => {
  it('rejects executable links, raw HTML blocks, H1 injection and unknown rendering properties', () => {
    for (const url of [
      'javascript:alert(1)',
      'data:text/html,<script>',
      '//external.test',
      'http://external.test',
      'https://user:secret@external.test',
      '/../studio',
    ])
      expect(safeLinkSchema.safeParse(url).success).toBe(false);
    for (const block of [
      { type: 'html', html: '<script>alert(1)</script>' },
      { type: 'heading', level: 1, text: 'Bad' },
      { type: 'paragraph', text: 'Safe', onClick: 'bad' },
    ])
      expect(richContentSchema.safeParse([block]).success).toBe(false);
    expect(safeLinkSchema.safeParse('/contact').success).toBe(true);
    expect(safeLinkSchema.safeParse('https://example.test/read').success).toBe(true);
    const blocks = richContentSchema.parse([
      { type: 'paragraph', text: 'Plain text <script> remains text.' },
      { type: 'list', items: ['One', 'Two'] },
    ]);
    expect(richText(blocks)).toContain('One Two');
  });
  it('rejects legacy junk labels and keeps gallery pagination/filter URLs stable', () => {
    for (const value of ['asd', 'WC', 'supports1', 'Supports', '  ']) {
      expect(galleryTitleSchema.safeParse(value).success).toBe(false);
      expect(galleryCaptionSchema.safeParse(value).success).toBe(false);
    }
    expect(
      galleryHref(
        galleryQuerySchema.parse({ category: 'events', album: 'approved-event', limit: 2 }),
        { page: 3 },
      ),
    ).toBe('/gallery?category=events&album=approved-event&page=3&limit=2');
    expect(galleryQuerySchema.safeParse({ album: '../studio' }).success).toBe(false);
    expect(galleryQuerySchema.safeParse({ limit: 999 }).success).toBe(false);
  });
});
