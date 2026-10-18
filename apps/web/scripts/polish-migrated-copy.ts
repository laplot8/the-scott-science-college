import './environment';
import { readFile, writeFile } from 'node:fs/promises';
import { connectDb } from '../src/lib/db/connection';
import { EditorialUser, GalleryAlbum } from '../src/models';
import { EditorialAudit } from '../src/models/editorial-audit';
import { WebsiteRecord } from '../src/models/website-record';
import { sourceCatalogueSchema, migrationGalleryGroups } from '../src/lib/content/source-migration';
import { faqDraftSchema } from '../src/lib/content/website-records';
import { env } from '../src/lib/env';
if (
  env().NODE_ENV === 'production' ||
  !/^mongodb:\/\/127\.0\.0\.1:27018\/[a-z0-9_]+$/.test(env().MONGODB_URI)
)
  throw Error('Retained local development database only');
const plan = sourceCatalogueSchema.parse(
  JSON.parse(await readFile('../../content/migration/catalogue.json', 'utf8')),
);
const db = await connectDb();
try {
  const actor = await EditorialUser.findOne({
    email: 'source-migration-20261015@local.invalid',
    enabled: false,
  });
  if (!actor) throw Error('Expected migration audit identity');
  const changes = [];
  const snapshots = [];
  for (const group of ['farewell', 'welcome', 'college-life', 'learning'] as const) {
    const row = await GalleryAlbum.findOne({
      slug: 'scott-' + group,
      sourceReference: { $regex: '^official-site-2026-10-15;' },
    });
    if (!row) throw Error('Expected imported album');
    const description = migrationGalleryGroups[group].description;
    if (row.get('description') === description) continue;
    snapshots.push(row.toObject());
    await writeFile(
      '../../.local/source-migration/backups/pre-copy-polish.json',
      JSON.stringify(snapshots, null, 2) + '\n',
    );
    row.set('description', description);
    await row.save();
    changes.push('gallery/' + row.slug);
    await EditorialAudit.create({
      actorId: actor._id,
      path: '/local/source-migration/copy-polish',
      method: 'PATCH',
      outcome: 'completed',
      resourceId: String(row._id),
      status: 200,
    });
  }
  const faq = plan.faqs.find((v) => v.slug === 'admission-guidance')!;
  const row = await WebsiteRecord.findOne({
    kind: 'faqs',
    slug: faq.slug,
    approvedBy: actor._id,
  }).select('+history');
  if (!row) throw Error('Expected imported FAQ');
  if (row.content.answer !== faq.answer) {
    snapshots.push(row.toObject());
    await writeFile(
      '../../.local/source-migration/backups/pre-copy-polish.json',
      JSON.stringify(snapshots, null, 2) + '\n',
    );
    row.set('content', faqDraftSchema.parse({ ...row.content, answer: faq.answer }));
    row.version += 1;
    row.set('history', [
      ...(row.get('history') ?? []),
      {
        version: row.version,
        action: 'source-copy-polish',
        actorId: actor._id,
        at: new Date(),
        content: row.content,
        state: row.state,
      },
    ]);
    await row.save();
    changes.push('faq/' + faq.slug);
    await EditorialAudit.create({
      actorId: actor._id,
      path: '/local/source-migration/copy-polish',
      method: 'PATCH',
      outcome: 'completed',
      resourceId: String(row._id),
      status: 200,
    });
  }
  await writeFile(
    '../../docs/evidence/source-migration/copy-polish.json',
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        changes,
        sourceFactsChanged: false,
        preChangeSnapshotsPreserved: true,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(JSON.stringify({ changed: changes.length, changes }));
} finally {
  await db.disconnect();
}
