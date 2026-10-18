import { beforeAll, afterAll, it, expect } from 'vitest';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { WebsiteRecord } from '@/models/website-record';
import { createWebsiteRecord, mutateWebsiteRecord } from '@/services/website-records';
import { approvedFaqs } from '@/repositories/website-records';
import { faqDraftSchema } from '@/lib/content/website-records';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_website_test_${Date.now()}`;
const actor = { _id: new Types.ObjectId(), role: 'Admin' },
  content = faqDraftSchema.parse({
    title: 'Synthetic admissions question?',
    slug: 'synthetic-faq',
    category: 'admissions',
    answer: 'Synthetic reviewed answer only for local tests.',
    sourceReference: 'PRIVATE synthetic approval',
    developmentOnly: false,
    publishedAt: new Date(Date.now() - 60000).toISOString(),
  });
beforeAll(async () => {
  await connectDb();
  await WebsiteRecord.createIndexes();
});
afterAll(async () => {
  await (await connectDb()).disconnect();
});
it('withholds drafts, enforces approval and updates public FAQ content from the CMS', async () => {
  const draft = await createWebsiteRecord('faqs', content, actor);
  expect(await approvedFaqs()).toEqual([]);
  await expect(
    mutateWebsiteRecord(
      'faqs',
      draft.id,
      { version: 0, action: 'publish', confirmAccuracy: true, content },
      { ...actor, role: 'Editor' },
    ),
  ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  await mutateWebsiteRecord(
    'faqs',
    draft.id,
    { version: 0, action: 'publish', confirmAccuracy: true, content },
    actor,
  );
  expect((await approvedFaqs())[0].answer).toBe(content.answer);
  expect(JSON.stringify(await approvedFaqs())).not.toContain('PRIVATE');
});
it('rejects stale edits, withdraws changes and recovers archived content as a new draft', async () => {
  const row = await WebsiteRecord.findOne();
  const current = row!.version;
  await expect(
    mutateWebsiteRecord(
      'faqs',
      String(row!._id),
      { version: current - 1, action: 'archive', confirmAccuracy: false },
      actor,
    ),
  ).rejects.toMatchObject({ code: 'CONFLICT' });
  const archived = await mutateWebsiteRecord(
    'faqs',
    String(row!._id),
    { version: current, action: 'archive', confirmAccuracy: false },
    actor,
  );
  expect(await approvedFaqs()).toEqual([]);
  const restored = await mutateWebsiteRecord(
    'faqs',
    archived.id,
    { version: archived.version, action: 'restore', revision: 0, confirmAccuracy: false },
    actor,
  );
  expect(restored.state).toBe('draft');
  expect(restored.content.title).toBe(content.title);
});
it('rejects HTML, invalid link targets and expired publication', async () => {
  expect(faqDraftSchema.safeParse({ ...content, answer: '<script>bad</script>' }).success).toBe(
    false,
  );
  expect(faqDraftSchema.safeParse({ ...content, links: ['javascript:bad'] }).success).toBe(false);
  const expired = {
    ...content,
    slug: 'expired-faq',
    expiresAt: new Date(Date.now() - 1000).toISOString(),
  };
  const draft = await createWebsiteRecord('faqs', expired, actor);
  await expect(
    mutateWebsiteRecord(
      'faqs',
      draft.id,
      { version: 0, action: 'publish', confirmAccuracy: true, content: expired },
      actor,
    ),
  ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
});
