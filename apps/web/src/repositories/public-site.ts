import 'server-only';
import { cache } from 'react';
import { z } from '@/lib/validation/runtime';
import { connectDb } from '@/lib/db/connection';
import { logEvent } from '@/lib/logging';
import { NewsArticle, NewsCategory, Notice, SiteSetting } from '@/models';
import { approvedFaculty } from './directory';
import { publicFilter } from './editorial';
import { approvedImage } from './media';
import { getGalleryHub, getGalleryAlbum } from './gallery';
import { getProgramHub } from './programs';
export { approvedImage } from './media';
import { newsTypes } from '@/lib/content/news';
import { approvedWebsiteNotices } from './website-records';
import {
  contactSettingSchema,
  homeSettingSchema,
  organizationSettingSchema,
  type ContentCard,
  type PublicNotice,
} from '@/lib/content/contracts';
const text = (v: unknown) => (typeof v === 'string' ? v : '');
export async function approvedSetting<S extends z.ZodType>(
  key: string,
  schema: S,
): Promise<z.output<S> | null> {
  const record = await SiteSetting.findOne({
    key,
    needsVerification: false,
    approvedAt: { $type: 'date' },
    approvedBy: { $type: 'objectId' },
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  }).lean();
  const result = schema.safeParse(record?.value);
  return result.success ? result.data : null;
}
/** Request-scoped only: shell rendering must not load every homepage collection. */
export const getPublicShell = cache(async () => {
  try {
    await connectDb();
    const [noticeDocs, websiteNotices, contact, home, organization] = await Promise.all([
      Notice.find({
        ...publicFilter,
        audience: 'public',
        publishedAt: { $lte: new Date() },
        $or: [{ expiresAt: { $gt: new Date() } }, { expiresAt: null }],
      })
        .sort({ publishedAt: -1 })
        .limit(5),
      approvedWebsiteNotices(),
      approvedSetting('publicContact', contactSettingSchema),
      approvedSetting('homeContent', homeSettingSchema),
      approvedSetting('organization', organizationSettingSchema),
    ]);
    const notices: PublicNotice[] = [
      ...websiteNotices,
      ...noticeDocs.map((d) => ({
        id: d._id.toString(),
        title: d.title,
        body: text(d.get('body')),
      })),
    ].slice(0, 5);
    return {
      unavailable: false,
      notices,
      contact,
      home,
      organization,
      logo: await approvedImage(home?.logoAssetId),
    };
  } catch {
    logEvent('public_shell_unavailable', { code: 'DATABASE_UNAVAILABLE' });
    return {
      unavailable: true,
      notices: [] as PublicNotice[],
      contact: null,
      home: null,
      organization: null,
      logo: undefined,
    };
  }
});
export const getPublicSite = cache(async () => {
  const shellPromise = getPublicShell();
  try {
    await connectDb();
    const [shell, programDocs, newsDocs, albumDocs, peopleDocs] = await Promise.all([
      shellPromise,
      getProgramHub({ q: '', category: '', page: 1, limit: 6 }),
      NewsArticle.find({
        ...publicFilter,
        publishedAt: { $lte: new Date() },
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      })
        .sort({ publishedAt: -1 })
        .limit(6),
      getGalleryHub({ q: '', category: '', album: '', page: 1, limit: 6 }),
      approvedFaculty('home').then((records) =>
        records.filter((v) => v.homeIntroduction).slice(0, 3),
      ),
    ]);
    if (shell.unavailable) throw new Error('Shell unavailable');
    const programs: ContentCard[] = programDocs.items.map((d) => ({
      title: d.title,
      slug: d.slug,
      description: d.summary || d.description,
      category: d.category,
    }));
    const categories = await NewsCategory.find({
      ...publicFilter,
      publishedAt: { $lte: new Date() },
    }).select('title');
    const news: ContentCard[] = await Promise.all(
      newsDocs.map(async (d) => ({
        title: d.title,
        slug: d.slug,
        description: text(d.get('excerpt')),
        date: d.publishedAt?.toISOString(),
        category:
          categories.find((v) => v._id.toString() === String(d.get('categoryId')))?.title ??
          newsTypes[d.get('newsType') as keyof typeof newsTypes] ??
          'College news',
        image: await approvedImage(d.get('assetId')),
      })),
    );
    const albums: ContentCard[] = albumDocs.albums.slice(0, 6);
    const people: ContentCard[] = await Promise.all(
      peopleDocs.map(async (d) => ({
        title: d.title,
        slug: d.slug,
        description: d.description,
        position: d.position,
        image: d.image,
      })),
    );
    return {
      ...shell,
      unavailable: false,
      programs,
      news,
      albums,
      people,
      hero: await approvedImage(shell.home?.heroAssetId),
    };
  } catch {
    logEvent('public_content_unavailable', { code: 'DATABASE_UNAVAILABLE' });
    const shell = await shellPromise;
    return {
      ...shell,
      unavailable: true,
      programs: [] as ContentCard[],
      news: [] as ContentCard[],
      albums: [] as ContentCard[],
      people: [] as ContentCard[],
      hero: undefined,
    };
  }
});
export async function getPublicDetail(section: string, slug: string) {
  if (!['news', 'gallery'].includes(section) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
    return null;
  await connectDb();
  if (section === 'news') {
    const model = NewsArticle;
    const doc = await model.findOne({
      ...publicFilter,
      slug,
      ...(section === 'news'
        ? {
            publishedAt: { $lte: new Date() },
            $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
          }
        : {}),
    });
    if (!doc) return null;
    return {
      title: doc.title,
      slug: doc.slug,
      body: text(doc.get(section === 'news' ? 'body' : 'description')),
      images: [] as NonNullable<ContentCard['image']>[],
    };
  }
  if (section === 'gallery') {
    const album = await getGalleryAlbum(slug);
    if (!album) return null;
    return {
      title: album.title,
      slug: album.slug,
      body: album.description,
      images: album.photos.map((v) => v.image),
    };
  }
  return null;
}
