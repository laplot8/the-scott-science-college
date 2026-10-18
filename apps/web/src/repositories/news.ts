import 'server-only';
import { cache } from 'react';
import type { QueryFilter } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { NewsArticle, NewsCategory } from '@/models';
import { publicFilter } from './editorial';
import { approvedImage } from './public-site';
import { keywordSearch, newsTypes, slugSchema, type NewsQuery } from '@/lib/content/news';
import type { ContentCard } from '@/lib/content/contracts';
import { resolveRichContent } from './rich-content';
export type PublicNews = ContentCard & {
  description: string;
  date: string;
  type: keyof typeof newsTypes;
  category: string;
  categorySlug?: string;
  featured: boolean;
  pinned: boolean;
  imageCaption?: string;
};
const string = (v: unknown) => (typeof v === 'string' ? v : '');
export const effectiveNewsFilter = () => ({
  ...publicFilter,
  publishedAt: { $lte: new Date() },
  $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
});
export async function newsDto(
  doc: InstanceType<typeof NewsArticle>,
  categories: Map<string, { title: string; slug: string }>,
): Promise<PublicNews> {
  const type = doc.get('newsType') as keyof typeof newsTypes;
  const category = categories.get(String(doc.get('categoryId')));
  return {
    title: doc.title,
    slug: doc.slug,
    description: string(doc.get('excerpt')),
    date: doc.publishedAt!.toISOString(),
    type: type in newsTypes ? type : 'college-news',
    category: category?.title ?? newsTypes[type] ?? newsTypes['college-news'],
    categorySlug: category?.slug,
    featured: doc.get('featured') === true,
    pinned: doc.get('pinned') === true,
    image: await approvedImage(doc.get('assetId')),
    imageCaption: string(doc.get('imageCaption')) || undefined,
  };
}
export async function publicCategories() {
  return NewsCategory.find({ ...publicFilter, publishedAt: { $lte: new Date() } })
    .select('title slug')
    .sort({ title: 1 })
    .limit(50);
}
export async function getNewsHub(query: NewsQuery) {
  await connectDb();
  const categoryDocs = await publicCategories();
  const categories = categoryDocs.map((v) => ({
    id: v._id.toString(),
    title: v.title,
    slug: v.slug,
  }));
  const categoryMap = new Map(categories.map((v) => [v.id, v]));
  const filter: QueryFilter<InstanceType<typeof NewsArticle>> = effectiveNewsFilter();
  // Bounded literal partial matching supports type-ahead without accepting user regex syntax.
  // Keep database pagination/time limits; never send the full article collection to the client.
  if (query.q)
    filter.$and = keywordSearch(query.q)
      .split(' ')
      .filter(Boolean)
      .map((word) => {
        const literal = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return {
          $or: ['title', 'excerpt', 'body'].map((field) => ({
            [field]: { $regex: literal, $options: 'i' },
          })),
        };
      });
  if (query.type) filter.newsType = query.type;
  if (query.category)
    filter.categoryId = categories.find((v) => v.slug === query.category)?.id ?? null;
  // A nonexistent/unapproved category must never behave like "all categories".
  if (query.category && !categories.some((v) => v.slug === query.category))
    filter._id = { $in: [] };
  const total = await NewsArticle.countDocuments(filter).maxTimeMS(3000);
  const pages = Math.max(1, Math.ceil(total / query.limit));
  const page = Math.min(query.page, pages);
  const [docs, featuredDoc, pinnedDocs] = await Promise.all([
    NewsArticle.find(filter)
      .sort({ publishedAt: -1, _id: -1 })
      .skip((page - 1) * query.limit)
      .limit(query.limit)
      .maxTimeMS(3000),
    !query.q && !query.type && !query.category && page === 1
      ? NewsArticle.findOne({ ...effectiveNewsFilter(), featured: true }).sort({
          publishedAt: -1,
          _id: -1,
        })
      : null,
    NewsArticle.find({ ...effectiveNewsFilter(), newsType: 'notices', pinned: true })
      .sort({ publishedAt: -1, _id: -1 })
      .limit(3),
  ]);
  return {
    items: await Promise.all(docs.map((d) => newsDto(d, categoryMap))),
    total,
    page,
    pages,
    limit: query.limit,
    categories,
    featured: featuredDoc ? await newsDto(featuredDoc, categoryMap) : null,
    notices: await Promise.all(pinnedDocs.map((d) => newsDto(d, categoryMap))),
  };
}
export const getNewsArticle = cache(async (slug: string) => {
  if (!slugSchema.safeParse(slug).success) return null;
  await connectDb();
  const doc = await NewsArticle.findOne({ ...effectiveNewsFilter(), slug });
  if (!doc) return null;
  const categories = await publicCategories();
  const blocks = await resolveRichContent(doc.get('richBody'));
  if (!blocks) return null;
  return {
    ...(await newsDto(
      doc,
      new Map(categories.map((v) => [v._id.toString(), { title: v.title, slug: v.slug }])),
    )),
    body: string(doc.get('body')),
    blocks,
    authorLabel: string(doc.get('authorLabel')) || undefined,
    authorKind:
      doc.get('authorKind') === 'Organization' ? ('Organization' as const) : ('Person' as const),
    modified:
      doc.get('contentUpdatedAt') instanceof Date &&
      doc.get('contentUpdatedAt').getTime() > doc.publishedAt!.getTime()
        ? (doc.get('contentUpdatedAt').toISOString() as string)
        : undefined,
    seoTitle: string(doc.get('seo')?.title),
    seoDescription: string(doc.get('seo')?.description),
  };
});
export async function relatedNews(slug: string, categorySlug?: string, type?: string) {
  await connectDb();
  const categories = await publicCategories();
  const category = categories.find((v) => v.slug === categorySlug);
  const filter = {
    ...effectiveNewsFilter(),
    slug: { $ne: slug },
    ...(category ? { categoryId: category._id } : type ? { newsType: type } : {}),
  };
  const docs = await NewsArticle.find(filter).sort({ publishedAt: -1, _id: -1 }).limit(3);
  return Promise.all(
    docs.map((v) =>
      newsDto(
        v,
        new Map(categories.map((c) => [c._id.toString(), { title: c.title, slug: c.slug }])),
      ),
    ),
  );
}
