import './environment';
import { writeFile } from 'node:fs/promises';
import { connectDb } from '../src/lib/db/connection';
import {
  AssetRecord,
  EditorialUser,
  FacultyProfile,
  GalleryAlbum,
  GalleryItem,
  Program,
  SiteSetting,
} from '../src/models';
import { WebsiteRecord } from '../src/models/website-record';
const db = await connectDb();
try {
  const publicContent = {
    state: 'published',
    needsVerification: false,
    developmentOnly: false,
  } as const;
  const result = {
    checkedAt: new Date().toISOString(),
    method: 'Read-only ordinary database count and policy audit; no records mutated.',
    programs: await Program.countDocuments(publicContent),
    privateProgramDrafts: await Program.countDocuments({ state: 'draft', needsVerification: true }),
    people: await FacultyProfile.countDocuments(publicContent),
    albums: await GalleryAlbum.countDocuments(publicContent),
    photographs: await GalleryItem.countDocuments(publicContent),
    approvedAssets: await AssetRecord.countDocuments({ rightsStatus: 'approved' }),
    heldAssets: await AssetRecord.countDocuments({ rightsStatus: 'pending' }),
    intakeEnabled: !!(await SiteSetting.exists({
      key: 'admissions',
      'value.applicationPolicy.enabled': true,
    })),
    finalLegalApprovals: await WebsiteRecord.countDocuments({
      kind: { $in: ['privacy', 'terms'] },
      state: 'published',
      needsVerification: false,
    }),
    enabledMigrationIdentities: await EditorialUser.countDocuments({
      email: 'source-migration-20261015@local.invalid',
      enabled: true,
    }),
  };
  if (
    result.programs !== 12 ||
    result.privateProgramDrafts !== 3 ||
    result.people !== 29 ||
    result.albums !== 4 ||
    result.photographs !== 17 ||
    result.approvedAssets !== 34 ||
    result.heldAssets !== 12 ||
    result.intakeEnabled ||
    result.finalLegalApprovals ||
    result.enabledMigrationIdentities
  )
    throw new Error(
      'Ordinary content/policy counts differ from the retained pre-maintenance evidence.',
    );
  await writeFile(
    '../../docs/evidence/ux-refinement/data-boundaries.json',
    JSON.stringify(result, null, 2) + '\n',
  );
  console.log(JSON.stringify(result));
} finally {
  await db.disconnect();
}
