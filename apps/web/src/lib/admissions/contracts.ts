import { z } from '@/lib/validation/runtime';
const line = (max: number) =>
  z
    .string()
    .trim()
    .min(1, 'This field is required.')
    .max(max)
    .refine((v) => !/[<>\u0000-\u001f]/.test(v), 'Use plain text.');
export const pakistanPhone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s()-]/g, ''))
  .refine(
    (v) => /^(?:\+92|0092|0)(?:3\d{9}|[124-9]\d{8,9})$/.test(v),
    'Enter a Pakistan phone number, for example 0300 1234567.',
  )
  .transform((v) => v.replace(/^0092/, '+92').replace(/^0/, '+92'));
export const applicationPolicySchema = z
  .object({
    enabled: z.boolean().default(false),
    revision: z
      .string()
      .trim()
      .max(80)
      .refine((v) => !/[<>\u0000-\u001f]/.test(v), 'Use a plain-text notice revision.')
      .default(''),
    privacyNotice: z
      .string()
      .trim()
      .max(4000)
      .refine((v) => !/[<>\u0000-\u0008]/.test(v), 'Use plain text.')
      .default(''),
    guardianConsent: z
      .string()
      .trim()
      .max(1000)
      .refine((v) => !/[<>\u0000-\u0008]/.test(v), 'Use plain text.')
      .default(''),
    retentionDays: z.number().int().min(1).max(3650).default(90),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.enabled)
      for (const key of ['revision', 'privacyNotice', 'guardianConsent'] as const)
        if (v[key].length < (key === 'revision' ? 1 : 40))
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: 'Management-approved policy text is required before enabling intake.',
          });
  });
export const academicRecordSchema = z
  .object({
    exam: line(100),
    board: line(160),
    year: z
      .number()
      .int()
      .min(1970)
      .max(new Date().getFullYear(), 'The examination year cannot be in the future.'),
    totalMarks: z.number().int().min(1).max(100000),
    obtainedMarks: z.number().int().min(0).max(100000),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.obtainedMarks > v.totalMarks)
      ctx.addIssue({
        code: 'custom',
        path: ['obtainedMarks'],
        message: 'Obtained marks cannot exceed total marks.',
      });
  });
export const applicantSchema = z
  .object({
    name: line(100),
    email: z
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    phone: pakistanPhone,
  })
  .strict();
export const guardianSchema = z
  .object({ name: line(100), relationship: z.enum(['parent', 'guardian']), phone: pakistanPhone })
  .strict();
export const programSelectionSchema = z
  .object({
    programSlug: z
      .string()
      .max(160)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Choose a program.'),
    combination: z.string().trim().max(300),
  })
  .strict();
export const applicationSchema = z
  .object({
    applicant: applicantSchema,
    guardian: guardianSchema,
    ...programSelectionSchema.shape,
    academics: z.array(academicRecordSchema).min(1).max(5),
    policyRevision: line(80),
    policyToken: z.string().regex(/^[a-f0-9]{64}$/),
    consent: z.literal(true, { error: 'Please confirm the privacy notice.' }),
    guardianConsent: z.literal(true, { error: 'Please confirm the guardian consent statement.' }),
  })
  .strict();
export type ApplicationInput = z.infer<typeof applicationSchema>;
export const referenceSchema = z
  .string()
  .regex(/^SC-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i)
  .transform((v) => v.toLowerCase().replace(/^sc-/, 'SC-'));
export const trackingStartSchema = z
  .object({
    reference: referenceSchema,
    email: z
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
  })
  .strict();
export const trackingVerifySchema = z
  .object({
    challenge: z.string().regex(/^[a-f0-9]{64}$/),
    code: z.string().regex(/^\d{8}$/, 'Enter the eight-digit code.'),
  })
  .strict();
export const applicationStatuses = {
  received: 'Received',
  'under-review': 'Under review',
  'additional-information': 'Additional information requested',
  approved: 'Approved',
  declined: 'Declined',
} as const;
export const applicationStatusSchema = z.enum([
  'received',
  'under-review',
  'additional-information',
  'approved',
  'declined',
]);
export const reviewMutationSchema = z
  .object({
    reference: referenceSchema,
    version: z.number().int().min(0),
    status: applicationStatusSchema,
    internalNote: z
      .string()
      .trim()
      .max(1000)
      .refine((v) => !/[<>\u0000-\u0008]/.test(v), 'Use plain text.'),
  })
  .strict();
export type ApplicantStatus = {
  reference: string;
  program: string;
  status: keyof typeof applicationStatuses;
  receivedAt: string;
  updatedAt: string;
  history: { status: keyof typeof applicationStatuses; at: string }[];
};
