import { z } from '@/lib/validation/runtime';
import { verifiedLine, verifiedText } from './verification';
import { legalDraftSchema } from './legal';
export const faqCategories = {
  admissions: 'Admissions',
  academics: 'Academics / Programs',
  scholarships: 'Scholarships',
  campus: 'Campus Life',
  help: 'General Website Help',
} as const;
export const helpfulLinks = {
  '/admissions': 'Admissions guidance',
  '/academics': 'Academic programs',
  '/contact': 'Contact the college',
  '/report-a-problem': 'Report a website problem',
} as const;
export const faqDraftSchema = z
  .object({
    title: verifiedLine(200).min(5),
    slug: z
      .string()
      .max(120)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    category: z.enum(['admissions', 'academics', 'scholarships', 'campus', 'help']),
    answer: verifiedText(3000).min(10),
    links: z
      .array(z.enum(['/admissions', '/academics', '/contact', '/report-a-problem']))
      .max(4)
      .default([]),
    sortOrder: z.number().int().min(0).max(10000).default(0),
    sourceReference: verifiedLine(1000).default(''),
    developmentOnly: z.boolean().default(true),
    publishedAt: z.iso.datetime({ offset: true }).nullable().default(null),
    expiresAt: z.iso.datetime({ offset: true }).nullable().default(null),
  })
  .strict();
export type FaqDraft = z.infer<typeof faqDraftSchema>;
export const noticeDraftSchema = faqDraftSchema
  .omit({ category: true, answer: true, links: true })
  .extend({ body: verifiedText(2000).min(10) })
  .strict();
export const websiteKindSchema = z.enum(['faqs', 'privacy', 'terms', 'notices']);
export type WebsiteKind = z.infer<typeof websiteKindSchema>;
export const websiteSchemas = {
  faqs: faqDraftSchema,
  privacy: legalDraftSchema,
  terms: legalDraftSchema,
  notices: noticeDraftSchema,
};
export const websiteMutationSchema = z
  .object({
    version: z.number().int().min(0),
    action: z.enum(['save-draft', 'send-review', 'publish', 'archive', 'restore']),
    confirmAccuracy: z.boolean().default(false),
    content: z.unknown().optional(),
    revision: z.number().int().min(0).optional(),
  })
  .strict();
export const websiteQuerySchema = z
  .object({
    q: verifiedLine(100).default(''),
    state: z.enum(['', 'draft', 'review', 'published', 'archived']).default(''),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();
