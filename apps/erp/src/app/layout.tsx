import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import collegeLogo from '../../assets/reports/college-logo.png';
import { HeaderWebsiteLink } from '@/components/header-website-link';
import { resolvePublicWebsiteUrl } from '@/lib/public-website-url';
import './globals.css';
import './teacher-presentation.css';
import './student-presentation.css';
import './clerk-presentation.css';
import './staff-presentation.css';
import './operational-polish.css';
import './principal-premium.css';
export const metadata: Metadata = {
  title: { default: 'Scott ERP · Local development', template: '%s · Scott ERP' },
  description: 'Private local College Management ERP',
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
            <span className="badge">Local synthetic demonstration</span>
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
          {children}
        </main>
        <footer>Private ERP · Asia/Karachi · Institutional policies pending approval</footer>
      </body>
    </html>
  );
}
