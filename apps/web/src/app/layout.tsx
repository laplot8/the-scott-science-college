import type { Metadata } from 'next';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { WebVitals } from '@/components/layout/web-vitals';
import { SiteMotion } from '@/components/layout/site-motion';
import { BackToTop } from '@/components/layout/back-to-top';
import { RouteScroll } from '@/components/layout/route-scroll';
import { ToastProvider } from '@/components/ui/toast-provider';
import { OfflineStatus, NoticeBanner } from '@/components/ui/site-feedback';
import { getPublicShell } from '@/repositories/public-site';
import './site.css';
import { publicIndexing } from '@/lib/seo/indexing';
import { approvedSetting } from '@/repositories/public-site';
import { seoDefaultsSchema } from '@/lib/content/studio';
import { connectDb } from '@/lib/db/connection';
export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  const index = await publicIndexing();
  const defaults = await connectDb()
    .then(() => approvedSetting('seoDefaults', seoDefaultsSchema))
    .catch(() => null);
  return {
    metadataBase: new URL(process.env.APP_URL ?? 'http://localhost:3000'),
    title: {
      default: defaults?.title ?? 'The Scott Science College',
      template: `%s | ${defaults?.title ?? 'The Scott Science College'}`,
    },
    description:
      defaults?.description ??
      'Explore The Scott Science College, academic information, admissions guidance and college news.',
    robots: { index, follow: index },
  };
}
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const data = await getPublicShell();
  return (
    <html lang="en">
      <body>
        <ToastProvider>
          <a className="skip" href="#main">
            Skip to content
          </a>
          {data.notices[0] && <NoticeBanner {...data.notices[0]} />}
          <Header logo={data.logo} />
          <OfflineStatus />
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <Footer contact={data.contact} logo={data.logo} />
          <WebVitals />
          <SiteMotion />
          <BackToTop />
          <RouteScroll />
        </ToastProvider>
      </body>
    </html>
  );
}
