import 'server-only';
import {
  approvedImage,
  approvedVideo,
  approvedCaptions,
  type ApprovedImage,
  type ApprovedVideo,
} from './media';
import { richContentSchema, type RichBlock } from '@/lib/content/rich-content';
export type PublicRichBlock =
  | Exclude<RichBlock, { type: 'image' | 'video' }>
  | { type: 'image'; image: ApprovedImage; caption: string }
  | {
      type: 'video';
      video: ApprovedVideo;
      captions?: string;
      poster?: ApprovedImage;
      caption: string;
    };
export async function resolveRichContent(raw: unknown): Promise<PublicRichBlock[] | null> {
  const parsed = richContentSchema.safeParse(raw ?? []);
  if (!parsed.success) return null;
  const blocks = await Promise.all(
    parsed.data.map(async (block): Promise<PublicRichBlock | null> => {
      if (block.type === 'image') {
        const image = await approvedImage(block.assetId);
        return image ? { type: 'image', image, caption: block.caption } : null;
      }
      if (block.type === 'video') {
        const [video, captions, poster] = await Promise.all([
          approvedVideo(block.assetId),
          approvedCaptions(block.captionAssetId),
          approvedImage(block.posterAssetId),
        ]);
        if (!video || (video.hasAudio && !captions)) return null;
        return { type: 'video', video, captions, poster, caption: block.caption };
      }
      return block;
    }),
  );
  return blocks.filter((v): v is PublicRichBlock => v !== null);
}
export async function richMediaApproved(blocks: RichBlock[]) {
  for (const block of blocks) {
    if (block.type === 'image' && !(await approvedImage(block.assetId))) return false;
    if (block.type === 'video') {
      const video = await approvedVideo(block.assetId);
      if (
        !video ||
        (video.hasAudio && !(await approvedCaptions(block.captionAssetId))) ||
        (block.posterAssetId && !(await approvedImage(block.posterAssetId)))
      )
        return false;
    }
  }
  return true;
}
