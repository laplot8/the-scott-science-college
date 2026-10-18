import { z } from '@/lib/validation/runtime';

export const migrationSourceUrl = z.url().refine((value) => {
  const url = new URL(value);
  return (
    url.protocol === 'https:' &&
    ['scott.edu.pk', 'www.scott.edu.pk'].includes(url.hostname) &&
    !url.username &&
    !url.password &&
    !url.port &&
    !url.search &&
    !url.hash
  );
}, 'Use an exact public college source URL.');

export const sourceCatalogueSchema = z
  .object({
    batchId: z.literal('official-site-2026-10-15'),
    programs: z.array(
      z.object({
        title: z.string(),
        slug: z.string(),
        category: z.enum(['intermediate', 'associate', 'undergraduate']),
        summary: z.string(),
        description: z.string(),
        subjects: z.array(z.string()),
        combinations: z.array(z.string()),
        sourceUrl: migrationSourceUrl,
      }),
    ),
    admissionOnlyDrafts: z.array(
      z.object({
        title: z.string(),
        slug: z.string(),
        sourceUrl: migrationSourceUrl,
        reason: z.string(),
      }),
    ),
    people: z.array(
      z.object({
        title: z.string(),
        slug: z.string(),
        position: z.string(),
        department: z.string(),
        qualifications: z.array(z.string()),
        leadershipGroup: z.enum(['board', 'administration', 'coordination']).nullable(),
        homeIntroduction: z.boolean(),
        image: migrationSourceUrl.nullable(),
        sourceUrl: migrationSourceUrl,
        sourceRoleMissing: z.boolean(),
      }),
    ),
    gallery: z.array(
      z.object({
        image: migrationSourceUrl,
        legacyCaption: z.string(),
        group: z.enum(['farewell', 'welcome', 'sports', 'college-life']),
        sourceUrl: migrationSourceUrl,
      }),
    ),
    additionalGallery: z.array(
      z.object({
        image: migrationSourceUrl,
        title: z.string(),
        group: z.enum(['college-life', 'learning']),
        sourceUrl: migrationSourceUrl,
      }),
    ),
    faqs: z.array(
      z.object({
        title: z.string(),
        slug: z.string(),
        category: z.enum(['admissions', 'academics', 'scholarships', 'campus', 'help']),
        answer: z.string(),
        links: z.array(z.enum(['/academics', '/admissions', '/contact', '/report-a-problem'])),
        sourceUrl: migrationSourceUrl,
      }),
    ),
  })
  .superRefine((value, context) => {
    for (const key of ['programs', 'people', 'admissionOnlyDrafts', 'faqs'] as const) {
      const slugs = value[key].map((item) => item.slug);
      if (new Set(slugs).size !== slugs.length)
        context.addIssue({ code: 'custom', path: [key], message: 'Duplicate migration identity.' });
    }
    if (new Set(value.gallery.map((photo) => photo.image)).size !== value.gallery.length)
      context.addIssue({
        code: 'custom',
        path: ['gallery'],
        message: 'Deduplicate source gallery images.',
      });
  });

export function sourceImageRole(
  url: string,
): 'logo' | 'portrait' | 'college-photo' | 'held-template' {
  migrationSourceUrl.parse(url);
  if (/\/uploads\/Scott-logo(?:-removebg-preview)?\.(jpeg|png)$/.test(url)) return 'logo';
  if (
    /\/uploads\/teacher_image\//.test(url) ||
    /(?:WhatsApp-Image-2024|\/Capture\.jpg|\/Asad-pic-)/.test(url)
  )
    return 'portrait';
  if (/\/uploads\/gallery\//.test(url) || /\/thumb_[1-6]\.jpeg$/.test(url)) return 'college-photo';
  return 'held-template';
}

export const migrationGalleryGroups = {
  farewell: {
    title: 'Farewell gathering',
    category: 'events',
    description: 'Farewell photographs and shared moments from the Scott community.',
  },
  welcome: {
    title: 'Welcome gathering',
    category: 'events',
    description: 'Welcoming gatherings and shared moments in the Scott community.',
  },
  sports: {
    title: 'Campus activities',
    category: 'campus',
    description: 'Activities and gatherings around the Scott campus.',
  },
  'college-life': {
    title: 'College life',
    category: 'campus',
    description: 'Activities, conversations and shared moments around Scott.',
  },
  learning: {
    title: 'Learning at Scott',
    category: 'academics',
    description: 'A closer look at practical learning at Scott.',
  },
} as const;
