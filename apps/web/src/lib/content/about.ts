import { z } from '@/lib/validation/runtime';
const copy = z.string().trim().min(1).max(3000);
const short = z.string().trim().min(1).max(160);
// These are editorial facts, not default marketing copy. The complete setting
// needs an approver and source evidence before the repository exposes it.
export const aboutSettingSchema = z
  .object({
    introduction: copy.optional(),
    story: copy.optional(),
    establishedYear: z.number().int().min(1900).max(new Date().getFullYear()).optional(),
    location: short.optional(),
    mission: copy.optional(),
    vision: copy.optional(),
    values: z
      .array(z.object({ title: short, description: copy }))
      .max(6)
      .default([]),
    environment: copy.optional(),
    facilities: z
      .array(z.object({ title: short, description: copy }))
      .max(6)
      .default([]),
    commitment: copy.optional(),
    campusAssetId: z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .optional(),
    campusCaption: z.string().trim().min(1).max(300).optional(),
    sourceReferences: z.array(copy).min(1).max(20),
  })
  .strict();
export type AboutContent = Omit<
  z.infer<typeof aboutSettingSchema>,
  'sourceReferences' | 'campusAssetId'
>;
