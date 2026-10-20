import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
export const metadata: Metadata = {
  title: { default: 'Scott ERP · Local development', template: '%s · Scott ERP' },
  description: 'Private local College Management ERP',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header>
          <Link href="/" className="brand">
            SCOTT <span>College management</span>
          </Link>
          <span className="badge">Local synthetic demonstration</span>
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
