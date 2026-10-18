import { beforeAll, afterAll, it, expect } from 'vitest';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { SiteSetting, Program } from '@/models';
import { publicSitemap } from '@/repositories/sitemap';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_seo_test_${Date.now()}`;
beforeAll(async () => {
  await connectDb();
});
afterAll(async () => {
  await (await connectDb()).disconnect();
});
it('sitemap honors indexing flag, environment, current host approval and real content update times', async () => {
  const actor = new Types.ObjectId(),
    origin = 'https://example.test';
  await SiteSetting.create({
    key: 'organization',
    value: { name: 'The Scott Science College', url: origin },
    needsVerification: false,
    approvedAt: new Date(),
    approvedBy: actor,
  });
  await Program.collection.insertOne({
    createdAt: new Date(),
    updatedAt: new Date(),
    title: 'Synthetic reviewed program',
    slug: 'synthetic-seo-program',
    category: 'intermediate',
    state: 'published',
    developmentOnly: false,
    needsVerification: false,
    approvedAt: new Date(),
    approvedBy: actor,
    publishedAt: new Date(Date.now() - 60000),
    sourceReference: 'Synthetic test source',
  });
  expect(await publicSitemap(origin, { environment: 'production', enabled: false })).toEqual([]);
  expect(await publicSitemap(origin, { environment: 'development', enabled: true })).toEqual([]);
  const urls = await publicSitemap(origin, { environment: 'production', enabled: true });
  expect(urls.some((v) => v.url.includes('/academics/'))).toBe(false);
  expect(urls.some((v) => v.url === `${origin}/academics`)).toBe(true);
  expect(urls.some((v) => /studio|track|apply|report-a-problem|privacy|terms/.test(v.url))).toBe(
    false,
  );
  await SiteSetting.updateOne({ key: 'organization' }, { $set: { expiresAt: new Date(0) } });
  expect(await publicSitemap(origin, { environment: 'production', enabled: true })).toEqual([]);
});
