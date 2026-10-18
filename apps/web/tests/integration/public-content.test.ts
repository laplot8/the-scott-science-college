import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import {
  allModels,
  Program,
  NewsArticle,
  Notice,
  FacultyProfile,
  GalleryAlbum,
  GalleryItem,
  AssetRecord,
  SiteSetting,
} from '@/models';
import { getPublicSite, getPublicDetail } from '@/repositories/public-site';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_public_test_${Date.now()}`;
const approved = {
  state: 'published',
  needsVerification: false,
  developmentOnly: false,
  approvedAt: new Date(),
  approvedBy: new Types.ObjectId(),
  publishedAt: new Date(Date.now() - 60000),
};
// Editorial schemas share inferred base fields and validate their extra fields at
// runtime. Use Mongoose set/save so those real schema validators also run here.
async function fixture(model: typeof NewsArticle, fields: Record<string, unknown>) {
  const record = new model();
  for (const [key, value] of Object.entries(fields)) record.set(key, value);
  return record.save();
}
describe('public editorial approval gates', () => {
  beforeAll(async () => {
    await connectDb();
    for (const m of Object.values(allModels)) await m.createIndexes();
  });
  afterAll(async () => {
    await (await connectDb()).disconnect();
  });
  it('withholds drafts, future/expired notices, unapproved contacts and unconsented people/images', async () => {
    await Promise.all(
      [
        { title: 'Unreviewed story', slug: 'unreviewed' },
        {
          title: 'Approved story',
          slug: 'approved-story',
          body: 'Reviewed body',
          excerpt: 'Reviewed excerpt',
          ...approved,
        },
        {
          title: 'Future story',
          slug: 'future-story',
          ...approved,
          publishedAt: new Date(Date.now() + 86400000),
        },
      ].map((fields) => fixture(NewsArticle, fields)),
    );
    await fixture(Program, {
      title: 'Synthetic reviewed program',
      slug: 'reviewed-program',
      ...approved,
      description: 'Testing publication filter only.',
      category: 'intermediate',
      sourceReference: 'Synthetic verified fixture only',
    });
    await Promise.all(
      [
        { title: 'Public notice', slug: 'public-notice', body: 'Public fixture', ...approved },
        {
          title: 'Expired notice',
          slug: 'expired-notice',
          ...approved,
          expiresAt: new Date(Date.now() - 1000),
        },
        {
          title: 'Future notice',
          slug: 'future-notice',
          ...approved,
          publishedAt: new Date(Date.now() + 86400000),
        },
      ].map((fields) => fixture(Notice, fields)),
    );
    await fixture(FacultyProfile, {
      title: 'Synthetic profile',
      slug: 'synthetic-profile',
      homeIntroduction: true,
      ...approved,
      consentApproved: false,
    });
    await SiteSetting.create({
      key: 'publicContact',
      value: { email: 'unreviewed@example.test' },
      needsVerification: true,
    });
    const asset = await AssetRecord.create({
      sourceUrl: 'https://example.test/photo.jpg',
      filename: 'fixture.jpg',
      width: 800,
      height: 600,
      alt: 'Synthetic test image',
      rightsStatus: 'pending',
    });
    const album = await fixture(GalleryAlbum, {
      title: 'Reviewed album',
      slug: 'reviewed-album',
      ...approved,
    });
    await fixture(GalleryItem, {
      title: 'Reviewed caption',
      slug: 'reviewed-caption',
      albumId: album._id,
      assetId: asset._id,
      alt: 'Synthetic test image',
      ...approved,
    });
    const data = await getPublicSite();
    expect(data.unavailable).toBe(false);
    expect(data.news.map((v) => v.slug)).toEqual(['approved-story']);
    expect(data.programs).toHaveLength(1);
    expect(data.people).toEqual([]);
    expect(data.contact).toBeNull();
    expect(data.notices.map((v) => v.title)).toEqual(['Public notice']);
    expect(data.albums).toEqual([]);
    expect(await getPublicDetail('news', 'unreviewed')).toBeNull();
    expect(await getPublicDetail('news', 'future-story')).toBeNull();
    expect((await getPublicDetail('news', 'approved-story'))?.body).toBe('Reviewed body');
    expect(await getPublicDetail('news', '../studio')).toBeNull();
  });
  it('validates settings and exposes only approved public fields', async () => {
    await SiteSetting.updateOne(
      { key: 'publicContact' },
      {
        $set: {
          value: { email: 'reviewed@example.test', address: 'Synthetic test address' },
          approvedBy: new Types.ObjectId(),
          needsVerification: false,
          approvedAt: new Date(),
        },
      },
    );
    await SiteSetting.create({
      key: 'organization',
      value: { name: 'The Scott Science College', url: 'javascript:alert(1)' },
      needsVerification: false,
      approvedAt: new Date(),
    });
    const data = await getPublicSite();
    expect(data.contact?.email).toBe('reviewed@example.test');
    expect(data.organization).toBeNull();
  });
});
