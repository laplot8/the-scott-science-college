import 'server-only';
import { cache } from 'react';
import { AssetRecord } from '@/models';
import { connectDb } from '@/lib/db/connection';
import { approvedImage } from './media';
import { logEvent } from '@/lib/logging';

export const sourceMediaReferences = {
  laboratory: 'https://scott.edu.pk/assets/frontend/img/thumb_3.jpeg',
  community: 'https://scott.edu.pk/assets/frontend/img/banner_1.jpeg',
  promotion:
    'https://scott.edu.pk/assets/frontend/img/119065840_196696068514751_6033381471094129153_n.jpg',
} as const;

export const getSourceMedia = cache(async () => {
  try {
    await connectDb();
    const records = await AssetRecord.find({
      sourceUrl: { $in: Object.values(sourceMediaReferences) },
      rightsStatus: 'approved',
    });
    const image = async (key: keyof typeof sourceMediaReferences) =>
      approvedImage(records.find((record) => record.sourceUrl === sourceMediaReferences[key])?._id);
    const [laboratory, promotion, community] = await Promise.all([
      image('laboratory'),
      image('promotion'),
      image('community'),
    ]);
    return { laboratory, promotion, community };
  } catch {
    logEvent('source_media_unavailable', { code: 'DATABASE_UNAVAILABLE' });
    return { laboratory: undefined, promotion: undefined, community: undefined };
  }
});
