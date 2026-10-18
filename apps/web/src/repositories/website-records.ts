import 'server-only';
import { connectDb } from '@/lib/db/connection';
import { WebsiteRecord } from '@/models/website-record';
import { faqDraftSchema, noticeDraftSchema } from '@/lib/content/website-records';
export async function approvedFaqs() {
  await connectDb();
  const result = [];
  for (const row of await WebsiteRecord.find({
    kind: 'faqs',
    state: 'published',
    needsVerification: false,
    approvedBy: { $type: 'objectId' },
    approvedAt: { $type: 'date' },
    'content.developmentOnly': false,
    'content.publishedAt': { $ne: null },
  }).limit(500)) {
    const parsed = faqDraftSchema.safeParse(row.content);
    if (!parsed.success) continue;
    const { sourceReference, developmentOnly, ...content } = parsed.data;
    if (
      !sourceReference ||
      developmentOnly ||
      !content.publishedAt ||
      Date.parse(content.publishedAt) > Date.now() ||
      (content.expiresAt && Date.parse(content.expiresAt) <= Date.now())
    )
      continue;
    result.push(content);
  }
  return result.sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
}
export async function approvedWebsiteNotices() {
  await connectDb();
  const result = [];
  for (const row of await WebsiteRecord.find({
    kind: 'notices',
    state: 'published',
    needsVerification: false,
    approvedAt: { $type: 'date' },
    approvedBy: { $type: 'objectId' },
  })
    .sort({ updatedAt: -1 })
    .limit(100)) {
    const parsed = noticeDraftSchema.safeParse(row.content);
    if (!parsed.success) continue;
    const content = parsed.data;
    if (
      content.developmentOnly ||
      !content.sourceReference ||
      !content.publishedAt ||
      Date.parse(content.publishedAt) > Date.now() ||
      (content.expiresAt && Date.parse(content.expiresAt) <= Date.now())
    )
      continue;
    result.push({
      id: String(row._id),
      title: content.title,
      body: content.body,
      sortOrder: content.sortOrder,
      publishedAt: Date.parse(content.publishedAt),
    });
  }
  return result
    .sort(
      (a, b) =>
        a.sortOrder - b.sortOrder || b.publishedAt - a.publishedAt || a.id.localeCompare(b.id),
    )
    .map(({ id, title, body }) => ({ id, title, body }));
}
