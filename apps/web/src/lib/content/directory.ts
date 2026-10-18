import { z } from '@/lib/validation/runtime';
import { verifiedLine, verifiedText } from './verification';
export const directoryKindSchema = z.enum(['faculty', 'vacancies']);
export type DirectoryKind = z.infer<typeof directoryKindSchema>;
export const leadershipGroups = {
  board: 'Academic leadership',
  administration: 'College leadership',
  coordination: 'Academic coordination',
} as const;
export const vacancyCategories = {
  academic: 'Academic',
  administration: 'Administration',
  'campus-support': 'Campus support',
} as const;
export const employmentTypes = {
  'full-time': 'Full time',
  'part-time': 'Part time',
  contract: 'Contract',
  temporary: 'Temporary',
} as const;
const base = {
  title: verifiedLine(160).min(1),
  slug: z
    .string()
    .max(160)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  sourceReference: verifiedLine(1000).default(''),
  developmentOnly: z.boolean().default(true),
  publishedAt: z.iso.datetime({ offset: true }).nullable().default(null),
  seoTitle: verifiedLine(80).default(''),
  seoDescription: verifiedLine(180).default(''),
};
export const facultyDraftSchema = z
  .object({
    ...base,
    position: verifiedLine(160).default(''),
    department: verifiedLine(120).default(''),
    specialty: verifiedLine(200).default(''),
    biography: verifiedText(4000).default(''),
    qualifications: z.array(verifiedLine(200).min(1)).max(8).default([]),
    leadershipGroup: z.enum(['board', 'administration', 'coordination']).nullable().default(null),
    currentAppointmentVerified: z.boolean().default(false),
    consentApproved: z.boolean().default(false),
    portraitApprovalConfirmed: z.boolean().default(false),
    verifiedUntil: z.iso.datetime({ offset: true }).nullable().default(null),
    homeIntroduction: z.boolean().default(false),
    appointmentYear: z
      .number()
      .int()
      .min(1900)
      .max(new Date().getFullYear())
      .nullable()
      .default(null),
    assetId: z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .nullable()
      .default(null),
  })
  .strict();
export const vacancyDraftSchema = z
  .object({
    ...base,
    category: z.enum(['academic', 'administration', 'campus-support']).nullable().default(null),
    employmentType: z
      .enum(['full-time', 'part-time', 'contract', 'temporary'])
      .nullable()
      .default(null),
    location: verifiedLine(200).default(''),
    summary: verifiedText(500).default(''),
    description: verifiedText(6000).default(''),
    requirements: z.array(verifiedLine(500).min(1)).max(15).default([]),
    closesAt: z.iso.datetime({ offset: true }).nullable().default(null),
    recruitmentStatus: z.enum(['open', 'closed']).default('closed'),
    applicationGuidance: verifiedText(1500).default(''),
  })
  .strict();
export const directorySchemas = { faculty: facultyDraftSchema, vacancies: vacancyDraftSchema };
export type FacultyDraft = z.infer<typeof facultyDraftSchema>;
export type VacancyDraft = z.infer<typeof vacancyDraftSchema>;
export const directoryMutationSchema = z
  .object({
    version: z.number().int().min(0),
    action: z.enum(['save-draft', 'send-review', 'publish', 'withdraw']),
    confirmAccuracy: z.boolean().default(false),
    content: z.unknown(),
  })
  .strict();
export type DirectoryMutation = z.infer<typeof directoryMutationSchema>;
export const directoryQuerySchema = z
  .object({
    q: verifiedLine(100).default(''),
    department: verifiedLine(120).default(''),
    category: z
      .union([z.literal(''), z.enum(['academic', 'administration', 'campus-support'])])
      .default(''),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(24).default(9),
  })
  .strict();
export type DirectoryQuery = z.infer<typeof directoryQuerySchema>;
