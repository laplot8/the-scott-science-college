import { z } from '@/lib/validation/runtime';
import { phoneSchema } from '@/lib/validation';
const line = z.string().trim().min(1).max(500);
export const contactSettingSchema = z.object({
  address: line.optional(),
  phone: phoneSchema.optional(),
  email: z.email().optional(),
  officeHours: z
    .array(z.object({ label: line, hours: line }).strict())
    .max(7)
    .default([]),
  coordinates: z
    .object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) })
    .strict()
    .optional(),
  socials: z
    .array(z.object({ label: line, url: z.url().refine((v) => v.startsWith('https://')) }))
    .max(6)
    .default([]),
});
export const homeSettingSchema = z.object({
  introduction: line.optional(),
  logoAssetId: z
    .string()
    .regex(/^[a-f0-9]{24}$/)
    .nullable()
    .optional(),
  heroAssetId: z
    .string()
    .regex(/^[a-f0-9]{24}$/)
    .nullable()
    .optional(),
  heroCaption: z.string().trim().max(300).optional(),
  features: z
    .array(z.object({ title: line, description: line }))
    .max(3)
    .default([]),
});
export const organizationSettingSchema = z.object({
  name: z.literal('The Scott Science College'),
  url: z.url().refine((v) => v.startsWith('https://')),
});
export type PublicContact = z.infer<typeof contactSettingSchema>;
export type PublicHome = z.infer<typeof homeSettingSchema>;
export type ContentCard = {
  title: string;
  slug: string;
  description?: string;
  date?: string;
  position?: string;
  category?: string;
  image?: {
    src: string;
    alt: string;
    width: number;
    height: number;
    credit?: string;
    blurDataURL?: string;
  };
};
export type PublicNotice = { id: string; title: string; body: string };
