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
  const actor = await EditorialUser.findOne({
    email: 'source-migration-20261015@local.invalid',
  }).select('_id enabled');
  if (!actor || actor.enabled) throw Error('Disabled migration audit identity required');
  const source = { sourceReference: { $regex: '^official-site-2026-10-15;' } };
  const approvedAssets = await AssetRecord.find({
    approvedBy: actor._id,
    rightsStatus: 'approved',
  }).select('_id sourceUrl sha256 width height');
  const heldAssets = await AssetRecord.find({
    rightsStatus: 'pending',
    sourceUrl: { $regex: '^https://scott.edu.pk/' },
  }).select('_id sourceUrl');
  const result = {
    checkedAt: new Date().toISOString(),
    programsPublished: await Program.countDocuments({
      ...source,
      state: 'published',
      needsVerification: false,
    }),
    programDrafts: await Program.countDocuments({
      ...source,
      state: 'draft',
      needsVerification: true,
    }),
    peoplePublished: await FacultyProfile.countDocuments({
      ...source,
      state: 'published',
      needsVerification: false,
    }),
    albumsPublished: await GalleryAlbum.countDocuments({ ...source, state: 'published' }),
    photosPublished: await GalleryItem.countDocuments({ ...source, state: 'published' }),
    faqsPublished: await WebsiteRecord.countDocuments({
      kind: 'faqs',
      approvedBy: actor._id,
      state: 'published',
    }),
    approvedAssets: approvedAssets.map((v) => ({
      id: String(v._id),
      sourceUrl: v.sourceUrl,
      sha256: v.sha256,
      width: v.width,
      height: v.height,
    })),
    heldAssets: heldAssets.map((v) => ({ id: String(v._id), sourceUrl: v.sourceUrl })),
    intakePolicyEnabled: !!(await SiteSetting.exists({
      key: 'admissions',
      'value.applicationPolicy.enabled': true,
    })),
    approvedLegalPolicies: await WebsiteRecord.countDocuments({
      kind: { $in: ['privacy', 'terms'] },
      state: 'published',
      needsVerification: false,
    }),
    migrationAuditIdentityEnabled: actor.enabled,
  };
  if (
    result.programsPublished !== 12 ||
    result.programDrafts !== 3 ||
    result.peoplePublished !== 29 ||
    result.photosPublished !== 16 ||
    result.intakePolicyEnabled ||
    result.approvedLegalPolicies ||
    result.approvedAssets.length !== 32
  )
    throw Error('Migration counts or boundaries differ');
  await writeFile(
    '../../docs/evidence/source-migration/library-audit.json',
    JSON.stringify(result, null, 2) + '\n',
  );
  console.log(
    JSON.stringify({
      programs: 12,
      draftPrograms: 3,
      people: 29,
      photos: 16,
      approvedAssets: approvedAssets.length,
      heldAssets: heldAssets.length,
      intakePolicyEnabled: false,
      approvedLegalPolicies: 0,
    }),
  );
} finally {
  await db.disconnect();
}
