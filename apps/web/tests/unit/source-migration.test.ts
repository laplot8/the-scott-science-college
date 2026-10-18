import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  migrationSourceUrl,
  sourceCatalogueSchema,
  sourceImageRole,
} from '@/lib/content/source-migration';
import { homeSettingSchema } from '@/lib/content/contracts';
const catalogue = JSON.parse(
  readFileSync(new URL('../../../../content/migration/catalogue.json', import.meta.url), 'utf8'),
);

describe('owner-authorized source migration boundaries', () => {
  it('deduplicates the source catalogue while keeping admission-selector-only offers separate', () => {
    const plan = sourceCatalogueSchema.parse(catalogue);
    expect(plan.programs).toHaveLength(12);
    expect(plan.people).toHaveLength(29);
    expect(plan.gallery).toHaveLength(10);
    expect(plan.admissionOnlyDrafts.map((v) => v.title)).toEqual([
      'I.Com',
      'BS Mathematics',
      'BS English',
    ]);
    expect(plan.programs.some((v) => v.title === 'BS English')).toBe(false);
    expect(
      sourceCatalogueSchema.safeParse({
        ...catalogue,
        programs: [...catalogue.programs, catalogue.programs[0]],
      }).success,
    ).toBe(false);
  });
  it('does not accept offsite or credential-bearing source URLs', () => {
    for (const url of [
      'http://scott.edu.pk/',
      'https://evil.test/photo.jpg',
      'https://scott.edu.pk@evil.test/a',
      'https://user:secret@scott.edu.pk/a',
      'https://scott.edu.pk/a?token=secret',
    ])
      expect(migrationSourceUrl.safeParse(url).success).toBe(false);
    expect(
      migrationSourceUrl.safeParse('https://scott.edu.pk/uploads/Scott-logo.jpeg').success,
    ).toBe(true);
  });
  it('holds generic templates, undated promotional banners and placeholder portraits', () => {
    for (const file of ['about1.jpg', 'course_1.png', 'banner_2.jpg'])
      expect(sourceImageRole(`https://scott.edu.pk/assets/frontend/img/${file}`)).toBe(
        'held-template',
      );
    expect(sourceImageRole('https://scott.edu.pk/uploads/user.jpg')).toBe('held-template');
    expect(sourceImageRole('https://scott.edu.pk/uploads/teacher_image/3.jpg')).toBe('portrait');
    expect(sourceImageRole('https://scott.edu.pk/assets/frontend/img/thumb_3.jpeg')).toBe(
      'college-photo',
    );
  });
  it('validates optional approved-media references without exposing arbitrary image URLs', () => {
    expect(homeSettingSchema.safeParse({ logoAssetId: 'https://evil.test/a' }).success).toBe(false);
    expect(
      homeSettingSchema.parse({ logoAssetId: 'a'.repeat(24), heroAssetId: null }).logoAssetId,
    ).toBe('a'.repeat(24));
    expect(homeSettingSchema.parse({}).features).toEqual([]);
  });
});
