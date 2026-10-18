import { z } from '@/lib/validation/runtime';
import { verifiedFaqSchema, verifiedText } from './verification';
export const programCategories = {
  intermediate: 'Intermediate',
  associate: 'Associate degree',
  undergraduate: 'Undergraduate',
} as const;
export const intakeLabels = {
  unknown: 'Contact admissions for details',
  open: 'Admissions open',
  closed: 'Admissions closed',
  upcoming: 'Intake upcoming',
} as const;
const line = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine(
      (v) => !/[<>\u0000-\u001f]/.test(v),
      'Use plain text without HTML or control characters.',
    );
export const programDraftSchema = z
  .object({
    title: line(160).min(3),
    slug: z
      .string()
      .max(160)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    category: z.enum(['intermediate', 'associate', 'undergraduate']).nullable().default(null),
    summary: line(500).default(''),
    description: z
      .string()
      .trim()
      .max(6000)
      .refine((v) => !/[<>\u0000-\u0008]/.test(v))
      .default(''),
    duration: line(100).default(''),
    structure: verifiedText(2000).default(''),
    studyGoals: z.array(line(300).min(1)).max(12).default([]),
    pathways: z.array(line(500).min(1)).max(12).default([]),
    facilities: z.array(line(300).min(1)).max(12).default([]),
    faqs: z.array(verifiedFaqSchema).max(12).default([]),
    accreditation: line(500).default(''),
    eligibility: line(1000).default(''),
    subjects: z.array(line(120).min(1)).max(20).default([]),
    combinations: z.array(line(300).min(1)).max(12).default([]),
    affiliation: line(300).default(''),
    intakeStatus: z.enum(['unknown', 'open', 'closed', 'upcoming']).default('unknown'),
    assetId: z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .nullable()
      .default(null),
    imageCaption: line(300).default(''),
    sortOrder: z.number().int().min(0).max(10000).default(0),
    sourceReference: z.string().trim().max(1000).default(''),
    developmentOnly: z.boolean().default(true),
    publishedAt: z.iso.datetime({ offset: true }).nullable().default(null),
    seoTitle: line(80).default(''),
    seoDescription: line(180).default(''),
  })
  .strict();
export const programMutationSchema = programDraftSchema
  .extend({
    version: z.number().int().min(0),
    action: z.enum(['save-draft', 'send-review', 'publish']),
    confirmAccuracy: z.boolean().default(false),
  })
  .strict();
export const programQuerySchema = z
  .object({
    q: z.string().trim().max(100).default(''),
    category: z
      .union([z.literal(''), z.enum(['intermediate', 'associate', 'undergraduate'])])
      .default(''),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(24).default(9),
  })
  .strict();
export type ProgramDraft = z.infer<typeof programDraftSchema>;
export type ProgramMutation = z.infer<typeof programMutationSchema>;
export type ProgramQuery = z.infer<typeof programQuerySchema>;
export function programHref(query: ProgramQuery, patch: Partial<ProgramQuery> = {}) {
  const merged = { ...query, ...patch };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(merged))
    if (value && !(key === 'page' && value === 1) && !(key === 'limit' && value === 9))
      params.set(key, String(value));
  return `/academics${params.size ? `?${params}` : ''}`;
}
export function programIdentity(title: string) {
  return title
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}
