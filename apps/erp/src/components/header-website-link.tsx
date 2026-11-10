'use client';

import { usePathname } from 'next/navigation';
import { WorkspaceIcon } from './workspace-icon';

/** Renders the sign-in header navigation button returning to the College public website. */
export function HeaderWebsiteLink({ href }: { href: string | null }) {
  const pathname = usePathname();
  if (pathname !== '/sign-in' || !href) return null;

  return (
    <a className="button secondary header-back-button" href={href} referrerPolicy="no-referrer">
      <WorkspaceIcon href="back" size={16} className="header-back-icon" />
      <span>Back to Website</span>
    </a>
  );
}
