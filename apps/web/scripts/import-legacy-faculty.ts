import './environment';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { connectDb } from '../src/lib/db/connection';
import { FacultyProfile } from '../src/models';
import { facultyDraftSchema } from '../src/lib/content/directory';
const source = z
  .object({
    sourceUrl: z.url(),
    records: z.array(
      z.object({
        name: z.string().min(1),
        designation: z.string(),
        qualifications: z.array(z.string()),
        image: z.object({ sourceUrl: z.url() }),
      }),
    ),
  })
  .parse(
    JSON.parse(
      await readFile(
        new URL('../../../content/imports/legacy-faculty-unverified.json', import.meta.url),
        'utf8',
      ),
    ),
  );
const db = await connectDb();
let created = 0,
  skipped = 0;
try {
  for (const record of source.records) {
    const slug = `legacy-${record.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}`;
    if (await FacultyProfile.exists({ slug })) {
      skipped++;
      continue;
    }
    const doc = new FacultyProfile();
    const { seoTitle, seoDescription, ...fields } = facultyDraftSchema.parse({
      title: record.name,
      slug,
      position: record.designation,
      qualifications: record.qualifications,
      developmentOnly: false,
      sourceReference: `Unverified legacy observation: ${source.sourceUrl}. Requires management confirmation; no email imported.`,
    });
    doc.set(fields);
    doc.set('seo', { title: seoTitle, description: seoDescription });
    doc.set('legacyImageSource', record.image.sourceUrl);
    await doc.save();
    created++;
  }
  console.log(
    JSON.stringify({
      createdPrivateUnverifiedDrafts: created,
      existingRecordsPreserved: skipped,
      published: 0,
      portraitFilesImported: 0,
    }),
  );
} finally {
  await db.disconnect();
}
