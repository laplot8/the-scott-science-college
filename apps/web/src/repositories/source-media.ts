import 'server-only';
import { cache } from 'react';
import { AssetRecord } from '@/models';
import { connectDb } from '@/lib/db/connection';
import { approvedImage } from './media';
import { logEvent } from '@/lib/logging';

export const sourceMediaReferences = {
  laboratory: 'https://scott.edu.pk/assets/frontend/img/thumb_3.jpeg',
  community: 'https://scott.edu.pk/assets/frontend/img/banner_1.jpeg',
  courtyard: 'https://scott.edu.pk/assets/frontend/img/thumb_6.jpeg',
  campusEvent: 'https://scott.edu.pk/uploads/gallery/b5a2dc2385ec45a96caa4b0ad3e9a2d4.jpeg',
  promotion:
    'https://scott.edu.pk/assets/frontend/img/119065840_196696068514751_6033381471094129153_n.jpg',
} as const;

// Some historical image records use page labels such as “Gallery” as alt text.
const legacyAlt: Partial<Record<keyof typeof sourceMediaReferences, string>> = {
  community: 'A group photograph of the Scott College community',
  laboratory: 'A collage of the college laboratory and science equipment',
  courtyard: 'A college gathering in the Scott campus courtyard',
  campusEvent: 'An outdoor gathering on the Scott College campus',
};
export const getSourceMedia = cache(async () => {
  try {
    await connectDb();
    const records = await AssetRecord.find({
      sourceUrl: { $in: Object.values(sourceMediaReferences) },
      rightsStatus: 'approved',
    });
    const image = async (key: keyof typeof sourceMediaReferences) => {
      const asset = await approvedImage(
        records.find((record) => record.sourceUrl === sourceMediaReferences[key])?._id,
      );
      const description = legacyAlt[key];
      return asset &&
        description &&
        /^(gallery|supports|education|scott college gallery photograph)$/i.test(asset.alt.trim())
        ? { ...asset, alt: description }
        : asset;
    };
    const [laboratory, promotion, community, courtyard, campusEvent] = await Promise.all([
      image('laboratory'),
      image('promotion'),
      image('community'),
      image('courtyard'),
      image('campusEvent'),
    ]);
    return { laboratory, promotion, community, courtyard, campusEvent };
  } catch {
    logEvent('source_media_unavailable', { code: 'DATABASE_UNAVAILABLE' });
    return {
      laboratory: undefined,
      promotion: undefined,
      community: undefined,
      courtyard: undefined,
      campusEvent: undefined,
    };
  }
});
