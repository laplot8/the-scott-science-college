import { z } from '@/lib/validation/runtime';
import { verifiedLine, verifiedText } from './verification';
import { contactSettingSchema, homeSettingSchema, organizationSettingSchema } from './contracts';
export const seoDefaultsSchema = z
  .object({ title: verifiedLine(100).min(5), description: verifiedLine(180).min(20) })
  .strict();
export const settingSchemas = {
  publicContact: contactSettingSchema.strict(),
  homeContent: homeSettingSchema.strict(),
  organization: organizationSettingSchema.strict(),
  seoDefaults: seoDefaultsSchema,
};
export const settingKeySchema = z.enum([
  'publicContact',
  'homeContent',
  'organization',
  'seoDefaults',
]);
export type SettingKey = z.infer<typeof settingKeySchema>;
export const settingMutationSchema = z
  .object({
    key: settingKeySchema,
    version: z.number().int().min(-1),
    action: z.enum(['save-draft', 'send-review', 'publish', 'archive', 'restore']),
    value: z.unknown(),
    sourceReference: verifiedLine(1000).default(''),
    confirmAccuracy: z.boolean().default(false),
    revision: z.number().int().min(0).optional(),
    expiresAt: z.iso.datetime({ offset: true }).nullable().default(null),
  })
  .strict();
export const inquiryMutationSchema = z
  .object({
    reference: z
      .string()
      .max(50)
      .regex(/^SC-[a-f0-9-]{36}$/),
    version: z.number().int().min(0),
    status: z.enum(['received', 'in-review', 'closed']),
    note: verifiedText(2000).default(''),
  })
  .strict();
