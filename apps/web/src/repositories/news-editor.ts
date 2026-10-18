import 'server-only';
import { AssetRecord } from '@/models';
import { publicCategories } from './news';
import { approvedImage } from './public-site';
import { approvedVideo, approvedCaptions } from './media';
export async function newsEditorOptions() {
  const [categories, assets] = await Promise.all([
    publicCategories(),
    AssetRecord.find({ rightsStatus: 'approved' }).sort({ createdAt: -1 }).limit(50),
  ]);
  const approved = await Promise.all(
    assets.map(async (asset) => {
      const image = await approvedImage(asset._id);
      return image ? { id: asset._id.toString(), alt: image.alt } : null;
    }),
  );
  const media = (
    await Promise.all(
      assets
        .filter((v) => v.mediaKind !== 'image')
        .map(async (v) =>
          (v.mediaKind === 'video' ? await approvedVideo(v._id) : await approvedCaptions(v._id))
            ? {
                id: v._id.toString(),
                alt: v.alt || v.filename || 'Approved media',
                kind: v.mediaKind!,
              }
            : null,
        ),
    )
  ).filter((v): v is NonNullable<typeof v> => v !== null);
  return {
    categories: categories.map((v) => ({ id: v._id.toString(), title: v.title })),
    images: approved.filter((v): v is NonNullable<typeof v> => v !== null),
    media,
  };
}
