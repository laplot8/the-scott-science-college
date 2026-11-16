import { z } from '@/lib/validation/runtime';
const safeText = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((v) => !/[<>\u0000-\u0008]/.test(v), 'Use plain text without HTML.');
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[\d ()-]{5,25}$/)
  .refine(
    (v) => v.replace(/\D/g, '').length >= 5,
    'Enter a phone number with at least five digits.',
  );
const inquiryBaseSchema = z
  .object({
    name: safeText(100),
    email: z
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    phone: phoneSchema.optional(),
    message: safeText(4000),
    consent: z.literal(true),
  })
  .strict();
export const contactCategories = {
  general: 'General question',
  admissions: 'Admissions',
  programs: 'Academic programs',
  visit: 'Campus visit',
  other: 'Other',
} as const;
export const contactSchema = inquiryBaseSchema
  .extend({
    category: z.enum(['general', 'admissions', 'programs', 'visit', 'other']).default('general'),
    subject: safeText(160)
      .refine((v) => !/[\r\n]/.test(v), 'Use a single-line subject.')
      .optional(),
    website: z.string().max(0, 'Leave this field empty.').optional(),
  })
  .strict();
export const supportSchema = inquiryBaseSchema
  .extend({
    category: z.enum(['content', 'accessibility', 'technical', 'other']),
    pageUrl: z
      .string()
      .regex(/^\/(?!\/)[a-zA-Z0-9/_-]*$/)
      .max(300),
  })
  .strict();
export const admissionSchema = inquiryBaseSchema
  .omit({ message: true })
  .extend({ programId: z.string().regex(/^[a-f0-9]{24}$/) })
  .strict();
export const loginSchema = z
  .object({
    email: z.email().transform((v) => v.toLowerCase()),
    password: z.string().min(1).max(128),
    totpCode: z
      .string()
      .trim()
      .regex(/^\d{6}$/)
      .optional(),
    recoveryCode: z.string().trim().min(8).max(32).optional(),
  })
  .strict();
export const paginationSchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();
