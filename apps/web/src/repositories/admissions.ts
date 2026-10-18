import 'server-only';
import { cache } from 'react';
import { connectDb } from '@/lib/db/connection';
import { SiteSetting } from '@/models';
import { admissionsContentSchema, effectiveAdmissionsStatus } from '@/lib/content/admissions';
import { approvedPrograms } from './programs';
import { approvedImage } from './media';
export const getAdmissions = cache(async () => {
  await connectDb();
  const [setting, programs] = await Promise.all([
    SiteSetting.findOne({
      key: 'admissions',
      needsVerification: false,
      approvedAt: { $type: 'date' },
      approvedBy: { $type: 'objectId' },
    }).lean(),
    approvedPrograms(),
  ]);
  const parsed = admissionsContentSchema.safeParse(setting?.value);
  // Verification expiry also withholds requirements, windows and process claims.
  const approved =
    parsed.success &&
    parsed.data.sourceReferences.length > 0 &&
    parsed.data.verifiedUntil &&
    new Date(parsed.data.verifiedUntil) > new Date()
      ? parsed.data
      : null;
  const content = approved
    ? (({ sourceReferences, assetId, ...fields }) => {
        void sourceReferences;
        void assetId;
        return fields;
      })(approved)
    : null;
  return {
    content,
    status: effectiveAdmissionsStatus(approved),
    programs,
    image: approved ? await approvedImage(approved.assetId) : undefined,
  };
});
export type PublicAdmissions = Awaited<ReturnType<typeof getAdmissions>>;
