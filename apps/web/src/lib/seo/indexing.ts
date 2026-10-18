import 'server-only';
import { cache } from 'react';
import { SiteSetting } from '@/models';
import { connectDb } from '@/lib/db/connection';
import { env } from '@/lib/env';
import { organizationSettingSchema } from '@/lib/content/contracts';
import { indexingOriginAllowed } from './indexing-policy';
export const publicIndexing = cache(async () => {
  const e = env(),
    url = new URL(e.APP_URL);
  if (!indexingOriginAllowed(e.NODE_ENV, e.PUBLIC_INDEXING, e.APP_URL)) return false;
  try {
    await connectDb();
    const record = await SiteSetting.findOne({
      key: 'organization',
      needsVerification: false,
      approvedAt: { $type: 'date' },
      approvedBy: { $type: 'objectId' },
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    }).lean();
    const organization = organizationSettingSchema.safeParse(record?.value);
    return organization.success && new URL(organization.data.url).origin === url.origin;
  } catch {
    return false;
  }
});
