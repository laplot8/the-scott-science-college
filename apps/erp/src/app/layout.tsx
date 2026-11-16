import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import collegeLogo from '../../assets/reports/college-logo.png';
import { HeaderWebsiteLink } from '@/components/header-website-link';
import { resolvePublicWebsiteUrl } from '@/lib/public-website-url';
import { ToastProvider } from '@/components/toast-provider';
import './globals.css';
import './teacher-presentation.css';
import './student-presentation.css';
import './clerk-presentation.css';
import './staff-presentation.css';
import './operational-polish.css';
import './principal-premium.css';
export const metadata: Metadata = {
  title: { default: 'The Scott Science College · ERP', template: '%s · The Scott Science College' },
  description: 'The Scott Science College - College Management ERP',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  const websiteUrl = resolvePublicWebsiteUrl();
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header>
          <Link href="/" className="brand">
            <Image src={collegeLogo} alt="" width={40} height={52} priority />
            <span className="brand-copy">
              SCOTT <span>Science College · Private ERP</span>
            </span>
          </Link>
          <div className="header-actions">
            <span className="badge">Institutional Portal</span>
            <HeaderWebsiteLink href={websiteUrl} />
          </div>
        </header>
        <main id="main">
          <noscript>
            <p className="status">
              Enable JavaScript to use secure ERP forms. Submissions are disabled until the
              application is ready.
            </p>
          </noscript>
          <ToastProvider>{children}</ToastProvider>
        </main>
        <footer>The Scott Science College · Management Portal · Asia/Karachi</footer>
      </body>
    </html>
  );
}
