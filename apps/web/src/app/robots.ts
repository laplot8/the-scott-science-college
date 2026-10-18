import type { MetadataRoute } from 'next';
import { publicIndexing } from '@/lib/seo/indexing';
import { env } from '@/lib/env';
export const dynamic = 'force-dynamic';
export default async function robots(): Promise<MetadataRoute.Robots> {
  return (await publicIndexing())
    ? {
        rules: {
          userAgent: '*',
          allow: '/',
          disallow: [
            '/studio',
            '/api',
            '/design-system',
            '/admissions/apply',
            '/admissions/track',
            '/report-a-problem/follow-up',
          ],
        },
        sitemap: new URL('/sitemap.xml', env().APP_URL).href,
      }
    : { rules: { userAgent: '*', disallow: '/' } };
}
