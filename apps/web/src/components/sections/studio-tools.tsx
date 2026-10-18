'use client';
import { clientFetch } from '@/lib/client-request';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { websiteRole } from '@/lib/auth/roles';
export function StudioTools({
  role = 'Editor',
  inquiryAccess = false,
  recruitmentAccess = false,
  supportAccess = false,
}: {
  role?: string;
  inquiryAccess?: boolean;
  recruitmentAccess?: boolean;
  supportAccess?: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const desks = [
    {
      label: 'Open news desk',
      href: '/studio/news',
      description: 'Draft stories, review content and manage publication.',
    },
    {
      label: 'Open gallery desk',
      href: '/studio/gallery',
      description: 'Organize albums and review photograph permissions.',
    },
    {
      label: 'Open program desk',
      href: '/studio/programs',
      description: 'Keep public academic information current.',
    },
    {
      label: 'Open faculty desk',
      href: '/studio/directory/faculty',
      description: 'Review public profiles, portraits and consent.',
    },
    {
      label: 'Open vacancy desk',
      href: '/studio/directory/vacancies',
      description: 'Manage approved roles and publication dates.',
    },
    {
      label: 'Open admissions content desk',
      href: '/studio/admissions',
      description: 'Maintain guidance and approved intake information.',
    },
    {
      label: 'Open announcement desk',
      href: '/studio/notices',
      description: 'Prepare timely website announcements.',
    },
    {
      label: 'Open FAQ desk',
      href: '/studio/faqs',
      description: 'Edit reviewed answers to common questions.',
    },
    {
      label: 'Open website settings',
      href: '/studio/settings',
      description: 'Review shared contact, branding and website settings.',
    },
    {
      label: 'Review privacy policy',
      href: '/studio/legal/privacy',
      description: 'Review revisions and institutional signoff.',
    },
    {
      label: 'Review terms of use',
      href: '/studio/legal/terms',
      description: 'Review website terms and approval evidence.',
    },
    {
      label: 'Manage my password',
      href: '/studio/account',
      description: 'Manage your editorial account security.',
    },
    ...(inquiryAccess
      ? [
          {
            label: 'Open confidential inquiries',
            href: '/studio/inquiries',
            description: 'Review inquiries within your granted access.',
          },
        ]
      : []),
    ...(recruitmentAccess
      ? [
          {
            label: 'Open confidential recruitment',
            href: '/studio/recruitment',
            description: 'Review applications within your granted access.',
          },
        ]
      : []),
    ...(supportAccess
      ? [
          {
            label: 'Open website support desk',
            href: '/studio/support',
            description: 'Review tickets and manage private support replies.',
          },
        ]
      : []),
    ...(websiteRole(role) === 'WebsiteAdmin'
      ? [
          {
            label: 'View website activity',
            href: '/studio/activity',
            description: 'Inspect metadata-only editorial audit history.',
          },
        ]
      : []),
  ];
  return (
    <>
      <div className="studio-tools-grid">
        {desks.map((desk) => (
          <Link
            key={desk.href}
            className="studio-tool-card"
            href={desk.href}
            aria-label={desk.label}
          >
            <strong>{desk.label} ↗</strong>
            <span>{desk.description}</span>
          </Link>
        ))}
      </div>
      <Button
        data-discard-changes
        variant="secondary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const response = await clientFetch('/api/auth/logout', { method: 'POST' });
            if (!response.ok) {
              setStatus('Sign-out failed. Please try again.');
              return;
            }
            router.refresh();
          } catch {
            setStatus('Sign-out service could not be reached.');
          } finally {
            setBusy(false);
          }
        }}
      >
        Sign out
      </Button>
      <p role="status">{status}</p>
    </>
  );
}
