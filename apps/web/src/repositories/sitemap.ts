import 'server-only';
import type { MetadataRoute } from 'next';
import { connectDb } from '@/lib/db/connection';
import { env } from '@/lib/env';
import { organizationSettingSchema } from '@/lib/content/contracts';
import { NewsArticle } from '@/models';
import { approvedVacancies } from './directory';
import { getGalleryHub } from './gallery';
import { approvedSetting } from './public-site';
import { effectiveNewsFilter } from './news';
import { getPrivacy, getTerms } from './legal';
import { indexingOriginAllowed } from '@/lib/seo/indexing-policy';
export async function publicSitemap(
  appUrl = env().APP_URL,
  policy = { environment: env().NODE_ENV as string, enabled: env().PUBLIC_INDEXING },
): Promise<MetadataRoute.Sitemap> {
  if (!indexingOriginAllowed(policy.environment, policy.enabled, appUrl)) return [];
  await connectDb();
  const organization = await approvedSetting('organization', organizationSettingSchema);
  if (!organization) return [];
  const canonical = new URL(organization.url);
  if (
    canonical.protocol !== 'https:' ||
    ['localhost', '127.0.0.1', '[::1]'].includes(canonical.hostname) ||
    canonical.origin !== new URL(appUrl).origin
  )
    return [];
  const [news, albums, vacancies] = await Promise.all([
    NewsArticle.find(effectiveNewsFilter()).select('slug updatedAt').sort({ _id: 1 }).limit(10000),
    getGalleryHub({ q: '', category: '', album: '', page: 1, limit: 12 }),
    approvedVacancies(),
  ]);
  return [
    ...(await Promise.all([getTerms(), getPrivacy()]))
      .filter((v) => v.approved)
      .map((v) => ({
        url: new URL(`/${v.content!.slug}`, canonical).href,
        lastModified: v.updatedAt,
      })),
    ...[
      '/',
      '/about',
      '/academics',
      '/admissions',
      '/news',
      '/gallery',
      '/faculty',
      '/careers',
      '/faq',
      '/contact',
    ].map((path) => ({ url: new URL(path, canonical).href })),
    ...news.map((v) => ({
      url: new URL(`/news/${v.slug}`, canonical).href,
      lastModified: v.updatedAt,
    })),
    ...albums.albums.map((v) => ({
      url: new URL(`/gallery/${v.slug}`, canonical).href,
      lastModified: v.updatedAt,
    })),
    ...vacancies.map((v) => ({
      url: new URL(`/careers/${v.slug}`, canonical).href,
      lastModified: v.updatedAt,
    })),
  ];
}
