import { notFound } from 'next/navigation';
import { getNewsArticle, relatedNews } from '@/repositories/news';
import { getPublicShell } from '@/repositories/public-site';
import { NewsArticleView } from '@/components/sections/news-article';
import { pageMetadata } from '@/lib/seo';
import { env } from '@/lib/env';
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const item = await getNewsArticle((await params).slug);
  if (!item) notFound();
  const meta = pageMetadata(
    item.seoTitle || item.title,
    item.seoDescription || item.description,
    `/news/${item.slug}`,
  );
  const images = [
    { url: `/api/news/${item.slug}/social-image`, width: 1200, height: 630, alt: item.title },
  ];
  return {
    ...meta,
    openGraph: {
      ...meta.openGraph,
      type: 'article' as const,
      publishedTime: item.date,
      ...(item.modified ? { modifiedTime: item.modified } : {}),
      images,
    },
    twitter: { ...meta.twitter, images },
  };
}
export default async function NewsDetail({ params }: Props) {
  const item = await getNewsArticle((await params).slug);
  if (!item) notFound();
  const { organization } = await getPublicShell();
  const related = await relatedNews(item.slug, item.categorySlug, item.type);
  const structured = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: item.title,
    description: item.description,
    datePublished: item.date,
    ...(item.modified ? { dateModified: item.modified } : {}),
    ...(item.authorLabel ? { author: { '@type': item.authorKind, name: item.authorLabel } } : {}),
    mainEntityOfPage: `${env().APP_URL}/news/${item.slug}`,
    ...(item.image ? { image: new URL(item.image.src, env().APP_URL).href } : {}),
    ...(organization ? { publisher: { '@type': 'Organization', ...organization } } : {}),
  };
  const breadcrumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: env().APP_URL },
      { '@type': 'ListItem', position: 2, name: 'News', item: `${env().APP_URL}/news` },
      {
        '@type': 'ListItem',
        position: 3,
        name: item.title,
        item: `${env().APP_URL}/news/${item.slug}`,
      },
    ],
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, '\\u003c') }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, '\\u003c') }}
      />
      <NewsArticleView item={item} related={related} />
    </>
  );
}
