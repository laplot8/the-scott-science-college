import './environment';
import { writeFile } from 'node:fs/promises';
import { connectDb } from '../src/lib/db/connection';
import { env } from '../src/lib/env';
import {
  Program,
  FacultyProfile,
  GalleryAlbum,
  GalleryItem,
  AssetRecord,
  SiteSetting,
  EditorialUser,
  AdmissionApplication,
} from '../src/models';
import { WebsiteRecord } from '../src/models/website-record';
if (!/^mongodb:\/\/127\.0\.0\.1:27018\/[a-z0-9_]+$/.test(env().MONGODB_URI))
  throw new Error('Read-only audit requires the retained local database.');
const db = await connectDb();
try {
  const published = {
    state: 'published',
    needsVerification: false,
    developmentOnly: false,
  } as const;
  const result = {
    checkedAt: new Date().toISOString(),
    readOnly: true,
    publishedPrograms: await Program.countDocuments(published),
    privateProgramDrafts: await Program.countDocuments({ state: 'draft', needsVerification: true }),
    publishedPeople: await FacultyProfile.countDocuments(published),
    publishedAlbums: await GalleryAlbum.countDocuments(published),
    publishedPhotos: await GalleryItem.countDocuments(published),
    approvedMedia: await AssetRecord.countDocuments({ rightsStatus: 'approved' }),
    heldMedia: await AssetRecord.countDocuments({ rightsStatus: 'pending' }),
    intakeEnabled: !!(await SiteSetting.exists({
      key: 'admissions',
      'value.applicationPolicy.enabled': true,
    })),
    approvedLegalPolicies: await WebsiteRecord.countDocuments({
      kind: { $in: ['privacy', 'terms'] },
      ...published,
    }),
    ordinaryApplications: await AdmissionApplication.countDocuments(),
    migrationIdentityEnabled: !!(await EditorialUser.exists({
      email: 'source-migration-20261015@local.invalid',
      enabled: true,
    })),
  };
  await writeFile(
    process.env.SCOTT_DATA_AUDIT_REPORT ?? '../../docs/evidence/redesign/data-audit.json',
    JSON.stringify(result, null, 2) + '\n',
  );
  console.log(JSON.stringify(result));
  if (result.intakeEnabled || result.migrationIdentityEnabled || result.approvedLegalPolicies)
    throw new Error('An approval boundary differs from the retained local state.');
} finally {
  await db.disconnect();
}
