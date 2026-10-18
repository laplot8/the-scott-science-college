import { z } from '@/lib/validation/runtime';
import { richContentSchema } from './rich-content';
export const newsTypes = {
  'college-news': 'College news',
  academic: 'Academic announcements',
  admissions: 'Admissions updates',
  achievements: 'Achievements',
  events: 'Events',
  notices: 'Notices',
} as const;
export const newsTypeSchema = z.enum([
  'college-news',
  'academic',
  'admissions',
  'achievements',
  'events',
  'notices',
]);
export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const objectIdSchema = z.string().regex(/^[a-f0-9]{24}$/);
export const searchSchema = z
  .string()
  .trim()
  .max(100)
  .refine((v) => !/[\u0000-\u001f\u007f]/.test(v), 'Use ordinary search words.')
  .refine((v) => !v || /[\p{L}\p{N}]/u.test(v), 'Enter at least one word or number.');
export const newsQuerySchema = z
  .object({
    q: searchSchema.default(''),
    type: newsTypeSchema.or(z.literal('')).default(''),
    category: slugSchema.or(z.literal('')).default(''),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(24).default(6),
  })
  .strict();
export type NewsQuery = z.infer<typeof newsQuerySchema>;
export function keywordSearch(q: string) {
  return (
    q
      .match(/[\p{L}\p{N}]+/gu)
      ?.slice(0, 20)
      .join(' ') ?? ''
  );
}
export function newsHref(query: NewsQuery, changes: Partial<NewsQuery> = {}) {
  const next = { ...query, ...changes };
  const params = new URLSearchParams();
  if (next.q) params.set('q', next.q);
  if (next.type) params.set('type', next.type);
  if (next.category) params.set('category', next.category);
  if (next.page > 1) params.set('page', String(next.page));
  if (next.limit !== 6) params.set('limit', String(next.limit));
  return `/news${params.size ? `?${params}` : ''}`;
}
export const newsDate = (date: string) =>
  new Intl.DateTimeFormat('en-PK', { dateStyle: 'long', timeZone: 'Asia/Karachi' }).format(
    new Date(date),
  );
export function karachiInput(date?: string | null) {
  if (!date) return '';
  return new Date(new Date(date).getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 16);
}
export const isoDateSchema = z.iso
  .datetime({ offset: true })
  .refine((v) => Number.isFinite(Date.parse(v)), 'Enter a valid date with a timezone.');
export const newsDraftSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    slug: slugSchema,
    excerpt: z.string().trim().max(500).default(''),
    body: z.string().trim().max(10000).default(''),
    richBody: richContentSchema.default([]),
    authorLabel: z.string().trim().max(100).default(''),
    authorKind: z.enum(['Person', 'Organization']).default('Person'),
    newsType: newsTypeSchema.default('college-news'),
    categoryId: objectIdSchema.or(z.literal('')).default(''),
    assetId: objectIdSchema.or(z.literal('')).default(''),
    imageCaption: z.string().trim().max(300).default(''),
    sourceReference: z.string().trim().max(1000).default(''),
    featured: z.boolean().default(false),
    pinned: z.boolean().default(false),
    developmentOnly: z.boolean().default(true),
    publishedAt: isoDateSchema.nullable().default(null),
    expiresAt: isoDateSchema.nullable().default(null),
  })
  .strict();
export const newsMutationSchema = newsDraftSchema
  .extend({
    version: z.number().int().min(0),
    action: z.enum(['save-draft', 'send-review', 'publish']),
    confirmAccuracy: z.boolean().default(false),
  })
  .strict();
export const archiveSchema = z.object({ version: z.number().int().min(0) }).strict();
export const categoryMutationSchema = z
  .object({
    title: z.string().trim().min(1).max(80),
    slug: slugSchema,
    confirmAccuracy: z.literal(true),
    sourceReference: z.string().trim().min(1).max(1000),
  })
  .strict();
export type NewsDraft = z.infer<typeof newsDraftSchema>;
export type NewsMutation = z.infer<typeof newsMutationSchema>;
