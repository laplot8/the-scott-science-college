import './environment';
import { Types } from 'mongoose';
import { z } from 'zod';
import { connectDb } from '../src/lib/db/connection';
import {
  allModels,
  NewsArticle,
  Program,
  GalleryAlbum,
  FacultyProfile,
  Vacancy,
} from '../src/models';
import { WebsiteRecord } from '../src/models/website-record';
import { faqDraftSchema, noticeDraftSchema } from '../src/lib/content/website-records';
import { privacyTemplate, termsTemplate } from '../src/lib/content/legal';
const uri = z
  .string()
  .regex(/^mongodb:\/\/127\.0\.0\.1:27018\/scott_demo_[a-z0-9_]+$/)
  .parse(process.env.SCOTT_DEMO_URI);
if (uri === process.env.MONGODB_URI)
  throw new Error('Demo seed must use a separate named demonstration database.');
process.env.MONGODB_URI = uri;
const db = await connectDb();
try {
  for (const model of Object.values(allModels)) await model.createIndexes();
  for (const [label, model] of [
    ['news', NewsArticle],
    ['program', Program],
    ['gallery', GalleryAlbum],
    ['faculty', FacultyProfile],
    ['vacancy', Vacancy],
  ] as const) {
    await model.updateOne(
      { slug: `synthetic-demo-${label}` },
      {
        $setOnInsert: {
          title: `SYNTHETIC DEMO ${label} — not college content`,
          slug: `synthetic-demo-${label}`,
          state: 'draft',
          __v: 0,
          needsVerification: true,
          developmentOnly: true,
        },
      },
      { upsert: true },
    );
  }
  const faq = faqDraftSchema.parse({
      title: 'SYNTHETIC DEMO website question?',
      slug: 'synthetic-demo-help',
      category: 'help',
      answer: 'This is demonstration content only. It does not establish college facts.',
      sourceReference: 'SYNTHETIC DEMO only',
    }),
    notice = noticeDraftSchema.parse({
      title: 'SYNTHETIC DEMO announcement',
      slug: 'synthetic-demo-notice',
      body: 'Demonstration of an unapproved private announcement draft.',
      sourceReference: 'SYNTHETIC DEMO only',
    });
  for (const [kind, content] of [
    ['faqs', faq],
    ['notices', notice],
    ['privacy', privacyTemplate()],
    ['terms', termsTemplate()],
  ] as const) {
    await WebsiteRecord.updateOne(
      { kind, slug: content.slug },
      {
        $setOnInsert: {
          kind,
          slug: content.slug,
          content,
          state: 'draft',
          needsVerification: true,
          version: 0,
          history: [],
          updatedBy: new Types.ObjectId('000000000000000000000022'),
        },
      },
      { upsert: true },
    );
  }
  console.log(
    'Separate demo database seeded idempotently. Every record is an unapproved draft. No account, password, personal submission, image rights or public college fact was created.',
  );
} finally {
  await db.disconnect();
}
