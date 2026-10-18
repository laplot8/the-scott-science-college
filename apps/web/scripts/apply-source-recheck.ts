import './environment';
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { connectDb } from '../src/lib/db/connection';
import { env } from '../src/lib/env';
import {
  AssetRecord,
  EditorialUser,
  Program,
  SiteSetting,
  GalleryAlbum,
  GalleryItem,
} from '../src/models';
import { EditorialAudit } from '../src/models/editorial-audit';
import { sourceBriefDescriptions } from '../src/lib/content/program-presentation';

if (
  env().NODE_ENV === 'production' ||
  !/^mongodb:\/\/127\.0\.0\.1:27018\/[a-z0-9_]+$/.test(env().MONGODB_URI)
)
  throw Error('Local retained database only.');
const root = resolve('../..');
const apply = process.argv.includes('--apply');
const db = await connectDb();
try {
  const actor = await EditorialUser.findOne({
    email: 'source-migration-20261015@local.invalid',
    enabled: false,
  });
  if (!actor) throw Error('Expected disabled migration audit identity.');
  const programs = await Program.find({
    state: 'published',
    sourceReference: /official-site-2026-10-15/,
  });
  if (programs.length !== 12 || programs.some((p) => !sourceBriefDescriptions[p.title]))
    throw Error('Source program set changed; review before applying.');
  const promotion = await AssetRecord.findOne({
    sourceUrl:
      'https://scott.edu.pk/assets/frontend/img/119065840_196696068514751_6033381471094129153_n.jpg',
  });
  if (!promotion?.filename || promotion.rightsStatus === 'rejected')
    throw Error('Source artwork unavailable or rejected.');
  const bytes = await readFile(resolve('.local/media', promotion.filename));
  if (createHash('sha256').update(bytes).digest('hex') !== promotion.sha256)
    throw Error('Source artwork hash mismatch.');
  const changes = programs.filter((p) => p.get('summary') !== sourceBriefDescriptions[p.title]);
  const baselinePath = resolve(root, '.local/source-recheck/before-data.json');
  const baseline = await readFile(baselinePath, 'utf8').then(
    (text) => JSON.parse(text) as { programs: { title: string; summary?: string }[] },
    () => null,
  );
  if (baseline && changes.length)
    throw Error('Later editorial changes require review; refusing to overwrite them.');
  const community = await AssetRecord.findOne({
    sourceUrl: 'https://scott.edu.pk/assets/frontend/img/banner_1.jpeg',
  });
  const album = await GalleryAlbum.findOne({ slug: 'scott-college-life', state: 'published' });
  if (!community?.filename || !album || community.rightsStatus === 'rejected')
    throw Error('Expected reviewed source community image and published album.');
  if (
    createHash('sha256')
      .update(await readFile(resolve('.local/media', community.filename)))
      .digest('hex') !== community.sha256
  )
    throw Error('Community image hash mismatch.');
  const completedPath = resolve(root, '.local/source-recheck/applied.json');
  const completed = await access(completedPath).then(
    () => true,
    () => false,
  );
  if (
    completed &&
    (promotion.rightsStatus !== 'approved' ||
      !promotion.consentApproved ||
      community.rightsStatus !== 'approved' ||
      !community.consentApproved)
  )
    throw Error('Later media withdrawal requires review; refusing to restore approval.');
  await mkdir(resolve(root, 'docs/evidence/source-recheck'), { recursive: true });
  if (apply) {
    const communityBackup = resolve(root, '.local/source-recheck/community-before.json');
    if (
      !(await access(communityBackup).then(
        () => true,
        () => false,
      ))
    )
      await writeFile(communityBackup, JSON.stringify(community.toObject(), null, 2));
    const backup = resolve(root, '.local/source-recheck/before-data.json');
    const exists = await access(backup).then(
      () => true,
      () => false,
    );
    if (!exists)
      await writeFile(
        backup,
        JSON.stringify(
          { programs: programs.map((p) => p.toObject()), promotion: promotion.toObject() },
          null,
          2,
        ),
      );
    for (const program of changes) {
      program.set('summary', sourceBriefDescriptions[program.title]);
      await program.save();
      await EditorialAudit.create({
        actorId: actor._id,
        path: '/maintenance/source-recheck',
        method: 'PATCH',
        outcome: 'completed',
        resourceId: String(program._id),
        status: 200,
      });
    }
    if (promotion.rightsStatus !== 'approved') {
      promotion.set({
        rightsStatus: 'approved',
        consentApproved: true,
        approvedBy: actor._id,
        alt: 'Scott-branded promotional artwork about reading and learning',
        credit: 'The Scott Science College — promotional artwork',
      });
      await promotion.save();
      await EditorialAudit.create({
        actorId: actor._id,
        path: '/maintenance/source-recheck',
        method: 'PATCH',
        outcome: 'completed',
        resourceId: String(promotion._id),
        status: 200,
      });
    }
    if (community.rightsStatus !== 'approved') {
      community.set({
        rightsStatus: 'approved',
        consentApproved: true,
        approvedBy: actor._id,
        alt: 'Group portrait of the Scott college community',
        credit: 'The Scott Science College',
      });
      await community.save();
      await EditorialAudit.create({
        actorId: actor._id,
        path: '/maintenance/source-recheck',
        method: 'PATCH',
        outcome: 'completed',
        resourceId: String(community._id),
        status: 200,
      });
    }
    if (!(await GalleryItem.exists({ assetId: community._id }))) {
      const photo = new GalleryItem({
        title: 'The Scott college community',
        slug: 'scott-source-community-group',
      });
      photo.set({
        caption: 'A gathering of the Scott college community.',
        alt: 'Group portrait of the Scott college community',
        albumId: album._id,
        assetId: community._id,
        sortOrder: 0,
        state: 'published',
        needsVerification: false,
        developmentOnly: false,
        publishedAt: new Date(),
        approvedAt: new Date(),
        approvedBy: actor._id,
        sourceReference:
          'Owner-authorized source recheck; https://www.scott.edu.pk/; https://scott.edu.pk/assets/frontend/img/banner_1.jpeg; 15 October 2026. No event date or participant names inferred.',
      });
      await photo.save();
      await EditorialAudit.create({
        actorId: actor._id,
        path: '/maintenance/source-recheck',
        method: 'POST',
        outcome: 'completed',
        resourceId: String(photo._id),
        status: 201,
      });
    }
  }
  const settings = await SiteSetting.find({
    key: { $in: ['aboutContent', 'homeContent', 'publicContact'] },
    needsVerification: false,
  }).lean();
  const report = {
    checkedAt: new Date().toISOString(),
    mode: apply ? 'applied' : 'dry-run',
    summariesChanged: apply ? changes.length : 0,
    summariesPlanned: changes.length,
    summariesChangedSinceBackup:
      baseline?.programs.filter((item) => item.summary !== sourceBriefDescriptions[item.title])
        .length ?? 0,
    programs: programs.map((p) => ({
      title: p.title,
      slug: p.slug,
      summary: sourceBriefDescriptions[p.title],
    })),
    promotion: {
      id: String(promotion._id),
      sourceUrl: promotion.sourceUrl,
      filename: promotion.filename,
      width: promotion.width,
      height: promotion.height,
      sha256: promotion.sha256,
      approved: promotion.rightsStatus === 'approved',
      purpose:
        'Branded promotional artwork only; not a campus photograph or an admission-open announcement.',
    },
    community: {
      id: String(community._id),
      sourceUrl: community.sourceUrl,
      filename: community.filename,
      width: community.width,
      height: community.height,
      sha256: community.sha256,
      approved: community.rightsStatus === 'approved',
      gallerySlug: 'scott-source-community-group',
    },
    reviewedSettings: settings.map((s) => ({ key: s.key, value: s.value })),
    dataDeleted: false,
    separateCourseDetails: 'Retained internally; public pages replaced by concise listing.',
  };
  await writeFile(
    resolve(root, 'docs/evidence/source-recheck', apply ? 'data-update.json' : 'data-plan.json'),
    JSON.stringify(report, null, 2),
  );
  if (apply && !completed)
    await writeFile(
      completedPath,
      JSON.stringify(
        {
          appliedAt: new Date().toISOString(),
          communityId: String(community._id),
          promotionId: String(promotion._id),
        },
        null,
        2,
      ),
    );
  console.log(
    JSON.stringify({
      mode: report.mode,
      programs: programs.length,
      summariesChanged: report.summariesChanged,
      summariesPlanned: changes.length,
      promotionApproved: report.promotion.approved,
      dataDeleted: false,
    }),
  );
} finally {
  await db.disconnect();
}
