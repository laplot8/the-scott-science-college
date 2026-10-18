import { z } from '@/lib/validation/runtime';
import { verifiedLine, verifiedText, verifiedFaqSchema } from './verification';
import { applicationPolicySchema } from '@/lib/admissions/contracts';
export const admissionsLabels = {
  unknown: 'Contact admissions to confirm current intake',
  open: 'Admissions open',
  closed: 'Admissions closed',
} as const;
export const admissionsContentSchema = z
  .object({
    applicationPolicy: applicationPolicySchema.default(() => applicationPolicySchema.parse({})),
    status: z.enum(['unknown', 'open', 'closed']).default('unknown'),
    verifiedUntil: z.iso.datetime({ offset: true }).nullable().default(null),
    opensAt: z.iso.datetime({ offset: true }).nullable().default(null),
    closesAt: z.iso.datetime({ offset: true }).nullable().default(null),
    introduction: verifiedText(1000).default(''),
    statusNote: verifiedText(700).default(''),
    eligibilityNote: verifiedText(1500).default(''),
    steps: z
      .array(
        z
          .object({ title: verifiedLine(100).min(1), description: verifiedText(600).min(1) })
          .strict(),
      )
      .max(6)
      .default([]),
    documents: z.array(verifiedLine(300).min(1)).max(15).default([]),
    afterApplying: verifiedText(1500).default(''),
    responseNote: verifiedText(700).default(''),
    guardianNote: verifiedText(700).default(''),
    scholarshipNote: verifiedText(1000).default(''),
    faqs: z.array(verifiedFaqSchema).max(12).default([]),
    assetId: z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .nullable()
      .default(null),
    imageCaption: verifiedLine(300).default(''),
    sourceReferences: z.array(verifiedLine(1000).min(1)).max(10).default([]),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.opensAt && value.closesAt && new Date(value.opensAt) >= new Date(value.closesAt))
      ctx.addIssue({
        code: 'custom',
        path: ['closesAt'],
        message: 'The closing time must be after the opening time.',
      });
  });
export const admissionsMutationSchema = z
  .object({
    version: z.number().int().min(0),
    action: z.enum(['save-draft', 'publish', 'withdraw']),
    confirmAccuracy: z.boolean().default(false),
    content: admissionsContentSchema,
  })
  .strict();
export type AdmissionsContent = z.infer<typeof admissionsContentSchema>;
export type AdmissionsMutation = z.infer<typeof admissionsMutationSchema>;
export function effectiveAdmissionsStatus(
  content: AdmissionsContent | null,
  now = new Date(),
): keyof typeof admissionsLabels {
  if (!content?.verifiedUntil || new Date(content.verifiedUntil) <= now) return 'unknown';
  if (content.status !== 'open') return content.status;
  if (
    (content.opensAt && new Date(content.opensAt) > now) ||
    (content.closesAt && new Date(content.closesAt) <= now)
  )
    return 'closed';
  return 'open';
}
export function admissionInquiryHref(slug?: string) {
  return slug
    ? `/contact?program=${encodeURIComponent(slug)}#inquiry`
    : '/contact?category=admissions#inquiry';
}
