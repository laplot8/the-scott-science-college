import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
import * as database from '@/lib/db/connection';
import { GET as publicNewsEndpoint } from '@/app/api/news/route';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { allModels, NewsArticle, FacultyProfile, SiteSetting, AssetRecord } from '@/models';
import { newsDraftSchema, newsMutationSchema, newsQuerySchema } from '@/lib/content/news';
import { createNewsDraft, mutateNews, archiveNews } from '@/services/news-editor';
import { getNewsHub, getNewsArticle } from '@/repositories/news';
import { getPublicAbout } from '@/repositories/about';
import { publicSitemap as buildPublicSitemap } from '@/repositories/sitemap';
const publicSitemap = (url?: string) =>
  buildPublicSitemap(url, { environment: 'production', enabled: true });
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_news_test_${Date.now()}`;
const admin = { _id: new Types.ObjectId(), role: 'Admin' };
const editor = { _id: new Types.ObjectId(), role: 'Editor' };
const source = 'Synthetic fixture approval, isolated test database only';
const past = new Date(Date.now() - 60000).toISOString();
async function draft(slug: string, extra = {}) {
  return createNewsDraft(
    newsDraftSchema.parse({
      title: `Synthetic ${slug}`,
      slug,
      body: 'Physics discovery\n\nSynthetic test content, not college news.',
      excerpt: 'Synthetic science test excerpt.',
      sourceReference: source,
      developmentOnly: false,
      publishedAt: past,
      ...extra,
    }),
  );
}
// Strip DTO metadata before validating a strict draft contract.
function mutation(
  record: Awaited<ReturnType<typeof draft>>,
  action: 'save-draft' | 'send-review' | 'publish',
  extra = {},
) {
  const { id, version, state, needsVerification, scheduled, ...fields } = record;
  void id;
  void state;
  void needsVerification;
  void scheduled;
  return newsMutationSchema.parse({ ...fields, version, action, confirmAccuracy: true, ...extra });
}
describe('About approval and News publication', () => {
  beforeAll(async () => {
    await connectDb();
    for (const m of Object.values(allModels)) await m.createIndexes();
  });
  afterAll(async () => {
    await (await connectDb()).disconnect();
  });
  it('keeps drafts/reviews private and enforces admin approval, sources and genuine content', async () => {
    const record = await draft('private-review');
    expect(await getNewsArticle(record.slug)).toBeNull();
    const reviewed = await mutateNews(record.id, mutation(record, 'send-review'), editor);
    expect(reviewed.state).toBe('review');
    expect(await getNewsArticle(record.slug)).toBeNull();
    await expect(
      mutateNews(record.id, mutation(reviewed, 'publish'), editor),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      mutateNews(record.id, mutation(reviewed, 'publish', { confirmAccuracy: false }), admin),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await expect(
      mutateNews(record.id, mutation(reviewed, 'publish', { developmentOnly: true }), admin),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await expect(
      mutateNews(record.id, mutation(reviewed, 'publish', { sourceReference: '' }), admin),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    const published = await mutateNews(record.id, mutation(reviewed, 'publish'), admin);
    expect((await getNewsArticle(published.slug))?.title).toBe(published.title);
    await expect(
      mutateNews(record.id, mutation(reviewed, 'save-draft'), admin),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    const changed = await mutateNews(
      record.id,
      mutation(published, 'save-draft', { title: 'Changed synthetic draft' }),
      editor,
    );
    expect(changed.needsVerification).toBe(true);
    expect(await getNewsArticle(record.slug)).toBeNull();
    const archived = await archiveNews(record.id, changed.version);
    expect(archived.state).toBe('archived');
    expect(await NewsArticle.exists({ _id: record.id })).toBeTruthy();
  });
  it('uses a real keyword index, effective dates, type filters, featured/pinned data and pagination', async () => {
    for (let i = 0; i < 8; i++) {
      const r = await draft(`physics-${i}`, {
        newsType: i < 4 ? 'academic' : 'events',
        featured: i === 0,
      });
      await mutateNews(r.id, mutation(r, 'publish'), admin);
    }
    const future = await draft('future-release', {
      publishedAt: new Date(Date.now() + 86400000).toISOString(),
    });
    await mutateNews(future.id, mutation(future, 'publish'), admin);
    const expired = await draft('expired-notice', {
      newsType: 'notices',
      pinned: true,
      publishedAt: new Date(Date.now() - 86400000).toISOString(),
      expiresAt: new Date(Date.now() - 60000).toISOString(),
    });
    await mutateNews(expired.id, mutation(expired, 'publish'), admin);
    const notice = await draft('active-notice', { newsType: 'notices', pinned: true });
    await mutateNews(notice.id, mutation(notice, 'publish'), admin);
    const hub = await getNewsHub(
      newsQuerySchema.parse({ q: 'physics', type: 'academic', page: 2, limit: 2 }),
    );
    expect(hub.total).toBe(4);
    expect(hub.page).toBe(2);
    expect(hub.pages).toBe(2);
    expect(hub.items).toHaveLength(2);
    expect(hub.items.every((v) => v.type === 'academic')).toBe(true);
    const partial = await getNewsHub(
      newsQuerySchema.parse({ q: '  PHYS  discov ', type: 'academic', limit: 2 }),
    );
    expect(partial.total).toBe(4);
    expect(partial.items).toHaveLength(2);
    expect((await getNewsHub(newsQuerySchema.parse({ q: 'future-rel' }))).total).toBe(0);
    const all = await getNewsHub(newsQuerySchema.parse({}));
    expect(all.total).toBe(9);
    expect(all.featured?.slug).toBe('physics-0');
    expect(all.notices.map((v) => v.slug)).toEqual(['active-notice']);
    expect(await getNewsArticle(future.slug)).toBeNull();
    expect(await getNewsArticle(expired.slug)).toBeNull();
    expect(
      (await getNewsHub(newsQuerySchema.parse({ category: 'unapproved-category' }))).total,
    ).toBe(0);
    expect((await getNewsHub(newsQuerySchema.parse({ q: 'nonexistentkeyword' }))).total).toBe(0);
    expect((await NewsArticle.listIndexes()).some((v) => v.name === 'news_keyword_search')).toBe(
      true,
    );
  });
  it('rejects publication with unapproved images and does not expose internal evidence', async () => {
    const asset = await AssetRecord.create({
      sourceUrl: 'https://example.test/synthetic.jpg',
      filename: 'synthetic.jpg',
      rightsStatus: 'pending',
    });
    const record = await draft('unapproved-cover', { assetId: asset._id.toString() });
    await expect(mutateNews(record.id, mutation(record, 'publish'), admin)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
    expect(JSON.stringify(await getNewsArticle('physics-0'))).not.toContain(source);
  });
  it('shows About facts and leadership only after evidence, factual and consent approval', async () => {
    await SiteSetting.create({
      key: 'aboutContent',
      value: { story: 'Synthetic college story', sourceReferences: [source] },
      needsVerification: true,
    });
    expect((await getPublicAbout()).content).toBeNull();
    await SiteSetting.updateOne(
      { key: 'aboutContent' },
      { $set: { needsVerification: false, approvedAt: new Date() } },
    );
    expect((await getPublicAbout()).content).toBeNull();
    await SiteSetting.updateOne({ key: 'aboutContent' }, { $set: { approvedBy: admin._id } });
    const profile = new FacultyProfile({
      title: 'Synthetic director',
      slug: 'synthetic-director',
      state: 'published',
      needsVerification: false,
      developmentOnly: false,
      approvedAt: new Date(),
      approvedBy: admin._id,
      publishedAt: new Date(past),
    });
    profile.set('leadershipGroup', 'board');
    profile.set('position', 'Synthetic role');
    profile.set('department', 'Synthetic leadership');
    profile.set('currentAppointmentVerified', true);
    profile.set('verifiedUntil', new Date(Date.now() + 86400000));
    profile.set('qualifications', ['Synthetic credential']);
    profile.set('sourceReference', source);
    profile.set('consentApproved', false);
    await profile.save();
    expect((await getPublicAbout()).profiles).toEqual([]);
    profile.set('consentApproved', true);
    await profile.save();
    const about = await getPublicAbout();
    expect(about.content?.story).toBe('Synthetic college story');
    expect(about.profiles[0]?.position).toBe('Synthetic role');
    expect(about.profiles[0]?.qualifications).toEqual(['Synthetic credential']);
    expect(JSON.stringify(about)).not.toContain(source);
  });
  it('returns a safe retryable API failure during a database outage', async () => {
    const unavailable = vi
      .spyOn(database, 'connectDb')
      .mockRejectedValueOnce(new Error('DATABASE_UNAVAILABLE'));
    try {
      const response = await publicNewsEndpoint(new Request('http://localhost:3000/api/news'));
      expect(response.status).toBe(503);
      expect(response.headers.get('cache-control')).toBe('no-store');
      const result = await response.json();
      expect(result.error.code).toBe('DATABASE_UNAVAILABLE');
      expect(result.error.message).toContain('try again');
      expect(JSON.stringify(result)).not.toContain('mongodb://');
    } finally {
      unavailable.mockRestore();
    }
  });
  it('withholds the sitemap until the canonical origin is approved and excludes private/future/expired content', async () => {
    expect(await publicSitemap()).toEqual([]);
    await SiteSetting.create({
      key: 'organization',
      value: { name: 'The Scott Science College', url: 'https://example.test' },
      needsVerification: true,
    });
    expect(await publicSitemap('https://example.test')).toEqual([]);
    await SiteSetting.updateOne(
      { key: 'organization' },
      { $set: { needsVerification: false, approvedAt: new Date(), approvedBy: admin._id } },
    );
    expect(await publicSitemap('http://localhost:3000')).toEqual([]);
    const urls = (await publicSitemap('https://example.test')).map((v) => v.url);
    expect(urls).toContain('https://example.test/about');
    expect(urls).toContain('https://example.test/news/physics-0');
    expect(
      urls.some((v) =>
        /private-review|future-release|expired-notice|studio|unapproved-cover/.test(v),
      ),
    ).toBe(false);
  });
});
