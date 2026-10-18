import { z } from '@/lib/validation/runtime';
import { objectIdSchema, slugSchema, isoDateSchema, searchSchema } from './news';
export const galleryCategories = {
  campus: 'Campus',
  academics: 'Academic activities',
  events: 'Events',
  sports: 'Sports',
  other: 'College life',
} as const;
export const galleryCategorySchema = z.enum(['campus', 'academics', 'events', 'sports', 'other']);
export const galleryTitleSchema = z
  .string()
  .trim()
  .min(3)
  .max(160)
  .refine(
    (v) => !['asd', 'wc', 'supports', 'supports1'].includes(v.toLowerCase().replace(/\s/g, '')),
    'Use a descriptive, college-approved title.',
  );
export const galleryCaptionSchema = z
  .string()
  .trim()
  .min(3)
  .max(500)
  .refine(
    (v) => !['asd', 'wc', 'supports', 'supports1'].includes(v.toLowerCase().replace(/\s/g, '')),
    'Use a descriptive, college-approved caption.',
  );
export const galleryQuerySchema = z
  .object({
    q: searchSchema.default(''),
    category: galleryCategorySchema.or(z.literal('')).default(''),
    album: slugSchema.or(z.literal('')).default(''),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(24).default(12),
  })
  .strict();
export type GalleryQuery = z.infer<typeof galleryQuerySchema>;
export function galleryHref(query: GalleryQuery, changes: Partial<GalleryQuery> = {}) {
  const next = { ...query, ...changes };
  const params = new URLSearchParams();
  if (next.q) params.set('q', next.q);
  if (next.category) params.set('category', next.category);
  if (next.album) params.set('album', next.album);
  if (next.page > 1) params.set('page', String(next.page));
  if (next.limit !== 12) params.set('limit', String(next.limit));
  return `/gallery${params.size ? `?${params}` : ''}`;
}
export const galleryAlbumDraftSchema = z
  .object({
    title: galleryTitleSchema,
    slug: slugSchema,
    description: z.string().trim().max(3000).default(''),
    category: galleryCategorySchema.default('other'),
    eventDate: isoDateSchema.nullable().default(null),
    sourceReference: z.string().trim().max(1000).default(''),
    developmentOnly: z.boolean().default(true),
    publishedAt: isoDateSchema.nullable().default(null),
  })
  .strict();
export const galleryAlbumMutationSchema = galleryAlbumDraftSchema
  .extend({
    version: z.number().int().min(0),
    action: z.enum(['save-draft', 'send-review', 'publish']),
    confirmAccuracy: z.boolean().default(false),
  })
  .strict();
export const galleryItemDraftSchema = z
  .object({
    title: galleryTitleSchema,
    assetId: objectIdSchema,
    alt: z.string().trim().min(5).max(500),
    caption: galleryCaptionSchema,
    sortOrder: z.number().int().min(0).max(10000).default(0),
    sourceReference: z.string().trim().max(1000).default(''),
    developmentOnly: z.boolean().default(true),
  })
  .strict();
export const galleryItemMutationSchema = galleryItemDraftSchema
  .extend({
    version: z.number().int().min(0),
    action: z.enum(['save-draft', 'send-review', 'publish']),
    confirmAccuracy: z.boolean().default(false),
  })
  .strict();
export type GalleryAlbumDraft = z.infer<typeof galleryAlbumDraftSchema>;
export type GalleryAlbumMutation = z.infer<typeof galleryAlbumMutationSchema>;
export type GalleryItemDraft = z.infer<typeof galleryItemDraftSchema>;
export type GalleryItemMutation = z.infer<typeof galleryItemMutationSchema>;
