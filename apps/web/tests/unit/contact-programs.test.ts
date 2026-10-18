import { describe, it, expect } from 'vitest';
import { contactSchema, supportSchema, admissionSchema } from '@/lib/validation';
import { contactSettingSchema } from '@/lib/content/contracts';
import { indexingOriginAllowed } from '@/lib/seo/indexing-policy';
import {
  programDraftSchema,
  programQuerySchema,
  programIdentity,
  programHref,
} from '@/lib/content/programs';
describe('Contact and program contracts', () => {
  it('keeps local and unapproved deployment indexing disabled', () => {
    expect(indexingOriginAllowed('development', true, 'https://example.test')).toBe(false);
    expect(indexingOriginAllowed('production', true, 'http://localhost:3000')).toBe(false);
    expect(indexingOriginAllowed('production', true, 'https://127.0.0.1')).toBe(false);
    expect(indexingOriginAllowed('production', false, 'https://example.test')).toBe(false);
    expect(indexingOriginAllowed('production', true, 'https://example.test')).toBe(true);
  });
  it('validates contact channels, coordinates and privacy/anti-spam fields', () => {
    const fields = {
      name: 'Synthetic test',
      email: 'test@example.test',
      message: 'Synthetic inquiry',
      consent: true,
    };
    expect(contactSchema.parse(fields).category).toBe('general');
    for (const extra of [
      { consent: false },
      { message: '<script>bad</script>' },
      { subject: 'header\r\nBcc: x@test.test' },
      { website: 'bot.test' },
      { category: { $ne: '' } },
      { phone: 'invalid phone' },
      { phone: '-----' },
    ])
      expect(contactSchema.safeParse({ ...fields, ...extra }).success).toBe(false);
    expect(
      supportSchema.safeParse({ ...fields, category: 'technical', pageUrl: '/academics' }).success,
    ).toBe(true);
    expect(
      admissionSchema.safeParse({
        name: fields.name,
        email: fields.email,
        consent: true,
        programId: 'a'.repeat(24),
      }).success,
    ).toBe(true);
    expect(
      contactSettingSchema.safeParse({ coordinates: { latitude: 100, longitude: 74 } }).success,
    ).toBe(false);
    expect(contactSettingSchema.parse({ email: 'test@example.test' }).officeHours).toEqual([]);
  });
  it('bounds program fields and keeps filtering URLs and duplicate identities stable', () => {
    expect(programIdentity('Synthetic F.Sc.')).toBe(programIdentity('synthetic fsc'));
    expect(
      programDraftSchema.parse({ title: 'Synthetic program', slug: 'synthetic' }).category,
    ).toBeNull();
    expect(
      programDraftSchema.safeParse({
        title: 'Synthetic program',
        slug: 'synthetic',
        affiliation: '<iframe>',
      }).success,
    ).toBe(false);
    expect(programQuerySchema.safeParse({ category: 'fake-degree' }).success).toBe(false);
    expect(programQuerySchema.safeParse({ limit: 999 }).success).toBe(false);
    expect(
      programHref({ q: 'physics & computing', category: 'intermediate', page: 2, limit: 6 }),
    ).toBe('/academics?q=physics+%26+computing&category=intermediate&page=2&limit=6');
  });
});
