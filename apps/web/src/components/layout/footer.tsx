'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import type { PublicContact } from '@/lib/content/contracts';
import { ArrowUpRight } from 'lucide-react';
import { CollegeBrand } from './college-brand';
import type { ApprovedImage } from '@/repositories/media';
export function Footer({ contact, logo }: { contact: PublicContact | null; logo?: ApprovedImage }) {
  const pathname = usePathname();
  if (pathname?.startsWith('/studio')) {
    return null;
  }
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-grid">
          <div>
            <CollegeBrand logo={logo} />
            <p>
              Explore. Ask questions.
              <br />
              Take your next step.
            </p>
          </div>
          <nav aria-label="Footer explore">
            <h2>Explore</h2>
            <Link href="/academics">Academics</Link>
            <Link href="/admissions">Admissions</Link>
            <Link href="/news">News & notices</Link>
            <Link href="/gallery">Gallery</Link>
            <Link href="/faculty">Faculty & leadership</Link>
            <Link href="/careers">Careers</Link>
          </nav>
          <nav aria-label="Footer help">
            <h2>Stay connected</h2>
            <Link href="/contact">Contact the college</Link>
            <Link href="/faq">Common questions</Link>
            <Link href="/privacy">Privacy policy</Link>
            <Link href="/terms">Terms of use</Link>
            <Link href="/report-a-problem">
              Report a website issue
              <ArrowUpRight size={14} aria-hidden />
            </Link>
          </nav>
          <div>
            <h2>Contact</h2>
            {contact?.address && <address>{contact.address}</address>}
            {contact?.phone && (
              <a href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}>{contact.phone}</a>
            )}
            {contact?.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
            {!contact?.address && !contact?.phone && !contact?.email && (
              <p>Use our inquiry form for program, admissions and campus questions.</p>
            )}
            {contact?.socials.map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">
                {s.label}
                <span className="sr-only"> (opens a new tab)</span>
              </a>
            ))}
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} The Scott Science College</span>
          <span className="developer-credit">
            Designed &amp; Developed by{' '}
            <a
              href="https://hantalyze.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Hantalyze (opens in a new tab)"
            >
              <span className="developer-credit-logo" aria-hidden="true">
                <Image
                  src="/brand/hantalyze-symbol.png"
                  alt=""
                  width={1254}
                  height={1254}
                  unoptimized
                  loading="lazy"
                />
              </span>
              <span>Hantalyze</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
