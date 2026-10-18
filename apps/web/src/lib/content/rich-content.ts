import { z } from '@/lib/validation/runtime';
const text = z.string().trim().min(1).max(3000);
const id = z.string().regex(/^[a-f0-9]{24}$/);
export const safeLinkSchema = z
  .string()
  .trim()
  .max(1000)
  .refine((value) => {
    if (/^\/(?!\/)[a-zA-Z0-9/_-]*(?:[?#][a-zA-Z0-9=&%_.~-]*)?$/.test(value)) return true;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password;
    } catch {
      return false;
    }
  }, 'Use a same-site path or an HTTPS URL without credentials.');
export const richBlockSchema = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('paragraph'),
      text,
      emphasis: z.enum(['none', 'strong', 'em']).default('none'),
    })
    .strict(),
  z
    .object({
      type: z.literal('heading'),
      text: text.max(160),
      level: z.union([z.literal(2), z.literal(3)]),
    })
    .strict(),
  z
    .object({
      type: z.literal('list'),
      items: z.array(text.max(500)).min(1).max(20),
      ordered: z.boolean().default(false),
    })
    .strict(),
  z
    .object({ type: z.literal('quote'), text, attribution: z.string().trim().max(160).default('') })
    .strict(),
  z.object({ type: z.literal('link'), label: text.max(160), href: safeLinkSchema }).strict(),
  z
    .object({
      type: z.literal('image'),
      assetId: id,
      caption: z.string().trim().max(300).default(''),
    })
    .strict(),
  z
    .object({
      type: z.literal('video'),
      assetId: id,
      captionAssetId: id.optional(),
      posterAssetId: id.optional(),
      caption: z.string().trim().max(300).default(''),
    })
    .strict(),
]);
export const richContentSchema = z
  .array(richBlockSchema)
  .max(60)
  .refine(
    (v) => JSON.stringify(v).length <= 24000 && richText(v).length <= 10000,
    'Keep rich content within 10,000 text characters and 24,000 total characters.',
  );
export type RichBlock = z.infer<typeof richBlockSchema>;
export function richText(blocks: RichBlock[]) {
  return blocks
    .map((block) =>
      'text' in block
        ? block.text
        : block.type === 'list'
          ? block.items.join(' ')
          : block.type === 'link'
            ? block.label
            : block.caption,
    )
    .join('\n\n');
}
