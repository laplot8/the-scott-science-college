'use client';

import { useState, useEffect, useCallback, type ReactNode } from 'react';
import { StudioSidebar } from './studio-sidebar';
import { StudioHeader } from './studio-header';
import { StudioFirstLoginBanner } from './first-login-banner';

interface StudioShellProps {
  children: ReactNode;
  user: {
    displayName: string;
    websiteRole: string;
    inquiryAccess?: boolean;
    recruitmentAccess?: boolean;
    supportAccess?: boolean;
    mustChangePassword?: boolean;
  };
}

export function StudioShell({ children, user }: StudioShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('scott_studio_sidebar_collapsed');
      if (stored !== null) {
        queueMicrotask(() => {
          setCollapsed(stored === 'true');
        });
      }
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  const handleToggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('scott_studio_sidebar_collapsed', String(next));
      } catch {
        // Ignore localStorage errors
      }
      return next;
    });
  };

  return (
    <div className="studio-shell">
      <StudioSidebar
        admin={user.websiteRole === 'WebsiteAdmin'}
        inquiry={!!user.inquiryAccess}
        recruitment={!!user.recruitmentAccess}
        support={!!user.supportAccess}
        collapsed={collapsed}
        onToggleCollapse={handleToggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={closeMobile}
      />

      <div className="studio-main-wrapper">
        <StudioHeader
          displayName={user.displayName}
          websiteRole={user.websiteRole}
          onOpenMobile={() => setMobileOpen(true)}
        />
        <div
          id="main-content"
          className="studio-content-canvas"
          role="region"
          aria-label="Studio content"
        >
          <StudioFirstLoginBanner mustChangePassword={user.mustChangePassword} />
          {children}
        </div>
      </div>
    </div>
  );
}
