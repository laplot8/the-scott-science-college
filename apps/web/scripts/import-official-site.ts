import './environment';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash, randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { Types, type Document } from 'mongoose';
import { z } from '../src/lib/validation/runtime';
import { connectDb } from '../src/lib/db/connection';
import { env } from '../src/lib/env';
import {
  AssetRecord,
  EditorialUser,
  FacultyProfile,
  GalleryAlbum,
  GalleryItem,
  Program,
  SiteSetting,
} from '../src/models';
import { EditorialAudit } from '../src/models/editorial-audit';
import { WebsiteRecord } from '../src/models/website-record';
import {
  sourceCatalogueSchema,
  sourceImageRole,
  migrationGalleryGroups,
  migrationSourceUrl,
} from '../src/lib/content/source-migration';
import { programDraftSchema, programIdentity } from '../src/lib/content/programs';
import { facultyDraftSchema } from '../src/lib/content/directory';
import { galleryAlbumDraftSchema, galleryItemDraftSchema } from '../src/lib/content/gallery';
import { aboutSettingSchema } from '../src/lib/content/about';
import { homeSettingSchema, contactSettingSchema } from '../src/lib/content/contracts';
import { faqDraftSchema } from '../src/lib/content/website-records';

const root = resolve('../..');
const readJson = async (file: string): Promise<unknown> =>
  JSON.parse((await readFile(resolve(root, file), 'utf8')).replace(/^\uFEFF/, ''));
const catalogue = sourceCatalogueSchema.parse(await readJson('content/migration/catalogue.json'));
const approval = z
  .object({
    rightsApproved: z.literal(true),
    identifiablePhotoConsentConfirmed: z.literal(true),
    recordedOn: z.literal('2026-10-15'),
  })
  .parse(await readJson('content/migration/owner-authorization.json'));
const assets = z
  .object({
    assets: z.array(
      z.object({
        sourceUrl: migrationSourceUrl,
        filename: z.string().regex(/^scott-[a-f0-9]{16}\.(png|webp)$/),
        sha256: z.string().regex(/^[a-f0-9]{64}$/),
        width: z.number().int().positive(),
        height: z.number().int().positive(),
        retrievedAt: z.string(),
        downloadStatus: z.literal('downloaded'),
      }),
    ),
  })
  .parse(await readJson('content/migration/assets.json')).assets;
if (
  env().NODE_ENV === 'production' ||
  !/^mongodb:\/\/127\.0\.0\.1:27018\/[a-z0-9_]+$/.test(env().MONGODB_URI)
)
  throw Error('Migration is restricted to the retained loopback development database.');
const apply = process.argv.includes('--apply');
for (const asset of assets) {
  const bytes = await readFile(resolve('.local/media', asset.filename));
  if (createHash('sha256').update(bytes).digest('hex') !== asset.sha256)
    throw Error('Media hash mismatch: ' + asset.filename);
}
if (!apply) {
  console.log(
    JSON.stringify({
      mode: 'dry-run',
      approvedOn: approval.recordedOn,
      programs: catalogue.programs.length,
      people: catalogue.people.length,
      gallery: catalogue.gallery.length + catalogue.additionalGallery.length,
      faqs: catalogue.faqs.length,
      admissionOnlyDrafts: catalogue.admissionOnlyDrafts.length,
      availableAssets: assets.length,
      databaseChanged: false,
    }),
  );
  process.exit(0);
}
const db = await connectDb();
const now = new Date();
const verifiedUntil = new Date(now.getTime() + 90 * 86400000);
const batch = catalogue.batchId;
const source = (url: string) =>
  `${batch}; ${url}; owner-authorized content/rights/consent migration, 15 October 2026; see content/migration/owner-authorization.json. Missing or conflicting claims remain withheld.`;
const counts: Record<string, number> = {};
const snapshots: Record<string, unknown>[] = [];
const outcomes: { scope: string; identity: string; result: string }[] = [];
const output = resolve(root, 'docs/evidence/source-migration');
await mkdir(output, { recursive: true });
let actorId: Types.ObjectId;
try {
  // Disabled non-human audit identity records the actual chat authorization. It
  // cannot log in, has no usable password and grants no confidential capability.
  let actor = await EditorialUser.findOne({ email: 'source-migration-20261015@local.invalid' });
  if (!actor)
    actor = await EditorialUser.create({
      email: 'source-migration-20261015@local.invalid',
      displayName: 'Owner-authorized source migration audit identity',
      role: 'WebsiteEditor',
      enabled: false,
      passwordHash: '!disabled-no-login-' + randomBytes(32).toString('hex'),
    });
  if (actor.enabled) throw Error('Migration audit identity must remain disabled.');
  actorId = actor._id;
  const published = {
    state: 'published',
    needsVerification: false,
    developmentOnly: false,
    publishedAt: now,
    approvedAt: now,
    approvedBy: actorId,
  };
  async function saveContent(
    doc: Document,
    fields: Record<string, unknown>,
    scope: string,
    legacy = false,
  ) {
    const identity = String(doc.get('slug') ?? doc.get('key') ?? fields.slug ?? fields.key);
    if (!doc.isNew) {
      const reference = String(doc.get('sourceReference') ?? '');
      if (reference.includes(batch)) {
        outcomes.push({ scope, identity, result: 'preserved-existing-import' });
        return;
      }
      if (!(legacy && doc.get('state') === 'draft' && doc.get('needsVerification') === true))
        throw Error('Refusing to overwrite unrelated editorial content: ' + scope + '/' + identity);
      snapshots.push({ scope, identity, before: doc.toObject() });
      await mkdir(resolve(root, '.local/source-migration/backups'), { recursive: true });
      await writeFile(
        resolve(root, '.local/source-migration/backups/pre-import.json'),
        JSON.stringify(snapshots, null, 2) + '\n',
      );
    }
    doc.set(fields);
    await doc.save();
    counts[scope] = (counts[scope] ?? 0) + 1;
    outcomes.push({ scope, identity, result: 'imported' });
    await EditorialAudit.create({
      actorId,
      path: '/local/source-migration/' + scope,
      method: 'POST',
      outcome: 'completed',
      resourceId: String(doc._id),
      status: 200,
    });
  }
  const assetIds = new Map<string, Types.ObjectId>();
  for (const asset of assets) {
    const role = sourceImageRole(asset.sourceUrl);
    const approved = role !== 'held-template';
    const person = catalogue.people.find((p) => p.image === asset.sourceUrl);
    const alt =
      role === 'logo'
        ? 'The Scott Science College official logo'
        : person
          ? person.title
          : role === 'college-photo'
            ? 'College community and campus activities at The Scott Science College'
            : 'Source template asset retained privately for migration audit';
    let record = await AssetRecord.findOne({ sha256: asset.sha256 });
    if (!record) {
      record = await AssetRecord.create({
        sha256: asset.sha256,
        width: asset.width,
        height: asset.height,
        filename: asset.filename,
        sourceUrl: asset.sourceUrl,
        retrievedAt: new Date(asset.retrievedAt),
        rightsStatus: approved ? 'approved' : 'pending',
        consentRequired: role !== 'logo',
        consentApproved: approved,
        approvedBy: approved ? actorId : undefined,
        alt,
        mediaKind: 'image',
        mimeType: asset.filename.endsWith('.png') ? 'image/png' : 'image/webp',
        credit: 'The Scott Science College',
        attributionRequired: false,
      });
      counts[approved ? 'approvedAssets' : 'heldAssets'] =
        (counts[approved ? 'approvedAssets' : 'heldAssets'] ?? 0) + 1;
    }
    if (approved) assetIds.set(asset.sourceUrl, record._id);
  }
  const image = (url: string | null) => (url ? (assetIds.get(url) ?? null) : null);
  for (const [index, entry] of catalogue.programs.entries()) {
    const fields = programDraftSchema.parse({
      title: entry.title,
      slug: entry.slug,
      category: entry.category,
      summary: entry.summary,
      description: entry.description,
      subjects: entry.subjects,
      combinations: entry.combinations,
      sourceReference: source(entry.sourceUrl),
      developmentOnly: false,
      sortOrder: index,
      publishedAt: now.toISOString(),
    });
    const { seoTitle, seoDescription, ...content } = fields;
    const doc =
      (await Program.findOne({ slug: fields.slug })) ?? new Program({ slug: fields.slug });
    await saveContent(
      doc,
      {
        ...content,
        ...published,
        dedupeKey: programIdentity(fields.title),
        seo: {
          title: seoTitle || fields.title,
          description: seoDescription || fields.summary.slice(0, 180),
        },
      },
      'programs',
    );
  }
  for (const entry of catalogue.admissionOnlyDrafts) {
    const fields = programDraftSchema.parse({
      title: entry.title,
      slug: entry.slug,
      sourceReference: source(entry.sourceUrl),
      description: entry.reason,
      developmentOnly: false,
    });
    const { seoTitle, seoDescription, ...content } = fields;
    void seoTitle;
    void seoDescription;
    await saveContent(
      (await Program.findOne({ slug: entry.slug })) ?? new Program({ slug: entry.slug }),
      {
        ...content,
        state: 'draft',
        needsVerification: true,
        dedupeKey: programIdentity(entry.title),
      },
      'programDrafts',
    );
  }
  for (const entry of catalogue.people) {
    const assetId = image(entry.image);
    const fields = facultyDraftSchema.parse({
      title: entry.title,
      slug: entry.slug,
      position: entry.position,
      department: entry.department,
      qualifications: entry.qualifications,
      leadershipGroup: entry.leadershipGroup,
      homeIntroduction: entry.homeIntroduction,
      portraitApprovalConfirmed: !!assetId,
      consentApproved: true,
      currentAppointmentVerified: true,
      verifiedUntil: verifiedUntil.toISOString(),
      assetId: assetId?.toString() ?? null,
      developmentOnly: false,
      sourceReference:
        source(entry.sourceUrl) +
        (entry.sourceRoleMissing
          ? ' Source has no individual designation; neutral Faculty member/Faculty labels are editorial grouping only.'
          : ''),
      publishedAt: now.toISOString(),
    });
    const { seoTitle, seoDescription, ...content } = fields;
    void seoTitle;
    void seoDescription;
    const doc =
      (await FacultyProfile.findOne({ slug: entry.slug })) ??
      new FacultyProfile({ slug: entry.slug });
    await saveContent(
      doc,
      {
        ...content,
        ...published,
        assetId,
        ...(entry.leadershipGroup ? {} : { leadershipGroup: undefined }),
      },
      'people',
      entry.slug.startsWith('legacy-'),
    );
  }
  const groupAlbums = new Map<string, Types.ObjectId>();
  const photos = [
    ...catalogue.gallery.map((v) => ({ ...v, title: migrationGalleryGroups[v.group].title })),
    ...catalogue.additionalGallery,
  ];
  for (const group of [...new Set(photos.map((v) => v.group))]) {
    const entry = migrationGalleryGroups[group];
    const fields = galleryAlbumDraftSchema.parse({
      ...entry,
      slug: 'scott-' + group,
      description: entry.description,
      developmentOnly: false,
      sourceReference: source('https://scott.edu.pk/index/gallery'),
      publishedAt: now.toISOString(),
    });
    const doc =
      (await GalleryAlbum.findOne({ slug: fields.slug })) ??
      new GalleryAlbum({ slug: fields.slug });
    await saveContent(doc, { ...fields, ...published }, 'albums');
    groupAlbums.set(group, doc._id);
  }
  const seenPhotos = new Set<string>();
  for (const [index, photo] of photos.entries()) {
    const assetId = image(photo.image);
    if (!assetId) throw Error('Missing approved gallery photo');
    if (seenPhotos.has(String(assetId))) continue;
    seenPhotos.add(String(assetId));
    const caption = `${photo.title} at The Scott Science College`;
    const fields = galleryItemDraftSchema.parse({
      title: photo.title,
      assetId: String(assetId),
      alt: caption,
      caption,
      sortOrder: index,
      sourceReference: source(photo.sourceUrl),
      developmentOnly: false,
    });
    const slug = 'scott-photo-' + assetId.toString();
    await saveContent(
      (await GalleryItem.findOne({ slug })) ?? new GalleryItem({ slug }),
      { ...fields, ...published, slug, albumId: groupAlbums.get(photo.group), assetId },
      'galleryPhotos',
    );
  }
  const settings: [string, unknown][] = [
    [
      'publicContact',
      contactSettingSchema.parse({
        address:
          'Saib Road, near Rural Health Center, Wahndo, P/O Khas, Tehsil Kamoke, Gujranwala, Pakistan.',
        phone: '+92556798418',
        email: 'scottsc.grw@gmail.com',
      }),
    ],
    [
      'homeContent',
      homeSettingSchema.parse({
        introduction:
          'At The Scott Science College in Wahndo, learning is an opportunity to develop scientific, intellectual and creative interests. Our purpose is to help students nurture their talents and contribute positively to society.',
        logoAssetId: String(image('https://scott.edu.pk/uploads/Scott-logo-removebg-preview.png')),
        heroAssetId: String(image('https://scott.edu.pk/assets/frontend/img/thumb_6.jpeg')),
        heroCaption: 'A closer look at life at Scott.',
        features: [
          {
            title: 'Learning with guidance',
            description:
              'Explore your interests with the college faculty and ask about academic and career guidance.',
          },
          {
            title: 'Scholarship guidance',
            description:
              'Ask admissions about the merit-based and need-based support described by the college, including current criteria and availability.',
          },
          {
            title: 'Libraries & laboratories',
            description:
              'The college describes science laboratories, computer labs and libraries as part of its learning environment.',
          },
        ],
      }),
    ],
    [
      'aboutContent',
      aboutSettingSchema.parse({
        introduction:
          'The Scott Science College serves learners in Wahndo, Gujranwala, with an emphasis on education, responsible citizenship and opportunity.',
        story:
          'Scott was created to improve access to education for young people in the area. Its stated purpose combines modern learning with the development of responsible citizens who can contribute to their communities and country.',
        location: 'Wahndo, Tehsil Kamoke, Gujranwala, Pakistan',
        mission:
          'To make quality education accessible to learners from different sections of society and help them develop their natural talents.',
        vision:
          'To support young people in pursuing scientific, intellectual and creative interests while contributing positively to society.',
        environment:
          'The college describes separate buildings for male and female students, alongside science laboratories, libraries and computer labs.',
        facilities: [
          {
            title: 'Science laboratories',
            description:
              'Practical learning facilities described by the college. Ask about the laboratories available for your subjects.',
          },
          {
            title: 'Libraries',
            description:
              'Library resources supporting study and learning. Contact the college for current access arrangements.',
          },
          {
            title: 'Computer labs',
            description:
              'Computer-based learning facilities described by the college. Ask about your program requirements.',
          },
        ],
        commitment:
          'The college aims to provide educational opportunity to young people from different sections of the local community.',
        campusAssetId: String(
          image('https://scott.edu.pk/uploads/gallery/3a85d28d53955c8e19a04a94daf81278.jpeg'),
        ),
        campusCaption: 'A gathering in the Scott college courtyard.',
        sourceReferences: [source('https://scott.edu.pk/index/aboutus')],
      }),
    ],
  ];
  for (const [key, value] of settings) {
    const doc = (await SiteSetting.findOne({ key })) ?? new SiteSetting({ key });
    await saveContent(
      doc,
      {
        key,
        value,
        sourceReference: source(
          key === 'publicContact'
            ? 'https://scott.edu.pk/index/contactus'
            : key === 'aboutContent'
              ? 'https://scott.edu.pk/index/aboutus'
              : 'https://www.scott.edu.pk/',
        ),
        needsVerification: false,
        editorialState: 'published',
        approvedAt: now,
        approvedBy: actorId,
        updatedBy: actorId,
      },
      'settings',
    );
  }
  for (const [index, faq] of catalogue.faqs.entries()) {
    const { sourceUrl, ...entry } = faq;
    const content = faqDraftSchema.parse({
      ...entry,
      sortOrder: index,
      sourceReference: source(sourceUrl),
      developmentOnly: false,
      publishedAt: now.toISOString(),
    });
    const doc =
      (await WebsiteRecord.findOne({ kind: 'faqs', slug: faq.slug })) ??
      new WebsiteRecord({ kind: 'faqs', slug: faq.slug });
    if (!doc.isNew) {
      outcomes.push({ scope: 'faqs', identity: faq.slug, result: 'preserved-existing-record' });
      continue;
    }
    doc.set({
      content,
      state: 'published',
      needsVerification: false,
      approvedAt: now,
      approvedBy: actorId,
      updatedBy: actorId,
      history: [
        {
          version: 0,
          action: 'owner-authorized-source-import',
          actorId,
          at: now,
          content,
          state: 'published',
        },
      ],
    });
    await doc.save();
    counts.faqs = (counts.faqs ?? 0) + 1;
    await EditorialAudit.create({
      actorId,
      path: '/local/source-migration/faqs',
      method: 'POST',
      outcome: 'completed',
      resourceId: String(doc._id),
      status: 200,
    });
  }
  const result = {
    checkedAt: new Date().toISOString(),
    batch,
    counts,
    outcomes,
    actorId: String(actorId),
    auditIdentityEnabled: false,
    facultyVerificationExpiresAt: verifiedUntil.toISOString(),
    databaseDocumentsDeleted: 0,
    retainedPreImportSnapshots: snapshots.length,
    admissionIntakeChanged: false,
    legalPolicyApprovalChanged: false,
    deploymentPerformed: false,
  };
  const initialReportExists = await access(resolve(output, 'import-results.json')).then(
    () => true,
    () => false,
  );
  await writeFile(
    resolve(output, initialReportExists ? 'repeat-import-results.json' : 'import-results.json'),
    JSON.stringify(result, null, 2) + '\n',
  );
  console.log(
    JSON.stringify({
      checkedAt: result.checkedAt,
      counts,
      preservedRecords: outcomes.filter((v) => v.result.startsWith('preserved')).length,
      databaseDocumentsDeleted: 0,
      admissionIntakeChanged: false,
    }),
  );
} finally {
  await db.disconnect();
}
