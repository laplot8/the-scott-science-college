'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, ChevronRight, ExternalLink, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { clientFetch } from '@/lib/client-request';

interface StudioHeaderProps {
  displayName: string;
  websiteRole: string;
  onOpenMobile: () => void;
}

const routeTitles: Record<string, string> = {
  '/studio': 'Dashboard Overview',
  '/studio/news': 'News & Updates',
  '/studio/news/new': 'Create News Article',
  '/studio/programs': 'Academic Offerings',
  '/studio/programs/new': 'Create Academic Program',
  '/studio/gallery': 'Photo Gallery Albums',
  '/studio/gallery/new': 'Create Gallery Album',
  '/studio/directory/faculty': 'Faculty Directory',
  '/studio/directory/vacancies': 'Career Vacancies',
  '/studio/notices': 'Public Announcements',
  '/studio/faqs': 'Frequently Asked Questions',
  '/studio/admissions': 'Admissions Management',
  '/studio/inquiries': 'Contact Inquiries',
  '/studio/recruitment': 'Recruitment Applications',
  '/studio/support': 'Website Support Desk',
  '/studio/settings': 'Website Settings',
  '/studio/legal/privacy': 'Privacy Policy',
  '/studio/legal/terms': 'Terms of Use',
  '/studio/activity': 'System Activity Log',
  '/studio/account': 'My Account Security',
};

export function StudioHeader({ displayName, websiteRole, onOpenMobile }: StudioHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  // Derive title from known routes or pattern
  let title = routeTitles[pathname];
  if (!title) {
    if (pathname.startsWith('/studio/news/')) title = 'Edit News Article';
    else if (pathname.startsWith('/studio/programs/')) title = 'Edit Program';
    else if (pathname.startsWith('/studio/gallery/')) title = 'Edit Album';
    else if (pathname.startsWith('/studio/directory/faculty/')) title = 'Edit Faculty Profile';
    else if (pathname.startsWith('/studio/directory/vacancies/')) title = 'Edit Vacancy';
    else title = 'Editorial Studio';
  }

  const handleLogout = async () => {
    if (busy) return;
    setBusy(true);
    setLogoutError('');
    try {
      const res = await clientFetch('/api/auth/logout', { method: 'POST' });
      const result = await res.json();
      if (!res.ok || result.success !== true) {
        throw new Error(result.error?.message ?? 'Sign out was not completed. Please try again.');
      }
      router.replace('/studio');
      router.refresh();
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : 'Could not sign out. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="studio-header">
      <div className="studio-header-left">
        <button
          type="button"
          className="studio-mobile-toggle"
          onClick={onOpenMobile}
          aria-label="Open sidebar menu"
        >
          <Menu size={22} />
        </button>

        <div className="studio-header-title-wrap">
          <nav aria-label="Breadcrumbs" className="studio-header-breadcrumbs">
            <Link href="/studio">Studio</Link>
            {pathname !== '/studio' && (
              <>
                <ChevronRight size={12} />
                <span>{title}</span>
              </>
            )}
          </nav>
          <div className="studio-header-title">{title}</div>
        </div>
      </div>

      <div className="studio-header-right">
        <span className="studio-env-pill" title="Private, role-restricted content workspace">
          Editorial Workspace
        </span>

        <Link
          href="/"
          className="studio-nav-item"
          target="_blank"
          rel="noreferrer"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: '0.8rem',
            color: 'var(--studio-text-muted)',
            textDecoration: 'none',
            padding: '6px 10px',
            borderRadius: 6,
            background: 'var(--studio-card-bg)',
            border: '1px solid var(--studio-border)',
          }}
          title="Preview public website in a new tab; unpublished changes will not appear"
        >
          <span>View Website</span>
          <ExternalLink size={13} />
        </Link>

        {/* User Identity Chip */}
        <div
          className="studio-user-chip"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '4px 10px 4px 6px',
            borderRadius: 8,
            border: '1px solid var(--studio-border)',
            background: 'var(--studio-card-bg)',
          }}
        >
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: '50%',
              background: 'var(--studio-navy)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.8rem',
              fontWeight: 600,
            }}
          >
            {displayName.charAt(0).toUpperCase()}
          </div>

          <div className="studio-user-info" style={{ display: 'flex', flexDirection: 'column' }}>
            <span
              style={{
                fontSize: '0.82rem',
                fontWeight: 600,
                color: 'var(--studio-navy)',
                lineHeight: 1.1,
              }}
            >
              {displayName}
            </span>
            <span
              style={{
                fontSize: '0.7rem',
                color: 'var(--studio-text-subtle)',
                lineHeight: 1.1,
                marginTop: 2,
              }}
            >
              {websiteRole === 'WebsiteAdmin'
                ? 'Website Administrator'
                : websiteRole === 'WebsiteEditor'
                  ? 'Content Editor'
                  : websiteRole}
            </span>
          </div>
        </div>

        {/* Sign Out Action */}
        <Button
          variant="outline"
          size="sm"
          onClick={handleLogout}
          disabled={busy}
          title="Sign out of Editorial Studio"
          style={{ gap: 6, color: 'var(--studio-error)' }}
        >
          <LogOut size={14} />
          <span className="sr-only sm:not-sr-only">{busy ? 'Signing out…' : 'Sign out'}</span>
        </Button>
        {logoutError && (
          <p role="alert" className="studio-logout-error">
            {logoutError}
          </p>
        )}
      </div>
    </div>
  );
}
