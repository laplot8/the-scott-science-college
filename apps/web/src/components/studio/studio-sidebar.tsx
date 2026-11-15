'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Newspaper,
  GraduationCap,
  Image as ImageIcon,
  Users,
  Briefcase,
  BellRing,
  HelpCircle,
  ClipboardList,
  Inbox,
  FileUser,
  LifeBuoy,
  Settings,
  ShieldCheck,
  FileText,
  Activity,
  KeyRound,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Building2,
} from 'lucide-react';

interface StudioSidebarProps {
  admin: boolean;
  inquiry: boolean;
  recruitment: boolean;
  support: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function StudioSidebar({
  admin,
  inquiry,
  recruitment,
  support,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: StudioSidebarProps) {
  const path = usePathname();
  const visualCollapsed = collapsed && !mobileOpen;
  const mobileCloseRef = useRef<HTMLButtonElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    mobileCloseRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseMobile();
      }
      if (event.key !== 'Tab' || !mobileNavRef.current) return;
      const controls = Array.from(mobileNavRef.current.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled])',
      )).filter((node) => node.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const isLinkActive = (href: string) => {
    if (href === '/studio') {
      return path === '/studio';
    }
    return path === href || path.startsWith(`${href}/`);
  };

  const navGroups = [
    {
      title: 'Overview',
      items: [
        { label: 'Overview', href: '/studio', icon: LayoutDashboard },
      ],
    },
    {
      title: 'Website Content',
      items: [
        { label: 'News', href: '/studio/news', icon: Newspaper },
        { label: 'Programs', href: '/studio/programs', icon: GraduationCap },
        { label: 'Gallery', href: '/studio/gallery', icon: ImageIcon },
        { label: 'People', href: '/studio/directory/faculty', icon: Users },
        { label: 'Vacancies', href: '/studio/directory/vacancies', icon: Briefcase },
        { label: 'Announcements', href: '/studio/notices', icon: BellRing },
        { label: 'FAQs', href: '/studio/faqs', icon: HelpCircle },
      ],
    },
    {
      title: 'Admissions & Operations',
      items: [
        { label: 'Admissions', href: '/studio/admissions', icon: ClipboardList },
        ...(inquiry
          ? [{ label: 'Inquiries', href: '/studio/inquiries', icon: Inbox }]
          : []),
        ...(recruitment
          ? [{ label: 'Recruitment', href: '/studio/recruitment', icon: FileUser }]
          : []),
        ...(support
          ? [{ label: 'Support', href: '/studio/support', icon: LifeBuoy }]
          : []),
      ],
    },
    {
      title: 'Administration',
      items: [
        { label: 'Settings', href: '/studio/settings', icon: Settings },
        { label: 'Privacy', href: '/studio/legal/privacy', icon: ShieldCheck },
        { label: 'Terms', href: '/studio/legal/terms', icon: FileText },
        ...(admin
          ? [{ label: 'Activity', href: '/studio/activity', icon: Activity }]
          : []),
        { label: 'Account', href: '/studio/account', icon: KeyRound },
      ],
    },
  ];

  return (
    <>
      {mobileOpen && (
        <div
          className="studio-modal-backdrop"
          style={{ zIndex: 45 }}
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        ref={mobileNavRef}
        aria-label="Editorial Studio sidebar"
        className={`studio-sidebar ${visualCollapsed ? 'collapsed' : ''} ${
          mobileOpen ? 'mobile-open' : ''
        }`}
      >
        <div className="studio-sidebar-brand">
          <Link href="/studio" onClick={onCloseMobile}>
            <div className="studio-brand-icon">
              <Building2 size={20} />
            </div>
            {!collapsed && (
              <div className="studio-brand-title">
                <span className="studio-brand-name">Scott Science</span>
                <span className="studio-brand-badge">Editorial Studio</span>
              </div>
            )}
          </Link>
          {mobileOpen && (
            <button
              type="button"
              ref={mobileCloseRef}
              className="studio-mobile-toggle"
              style={{ marginLeft: 'auto', color: '#fff' }}
              onClick={onCloseMobile}
              aria-label="Close navigation"
            >
              <X size={20} />
            </button>
          )}
        </div>

        <nav className="studio-sidebar-nav" aria-label="Editorial tools">
          {navGroups.map((group) => {
            if (!group.items.length) return null;
            return (
              <div key={group.title} className="studio-nav-group">
                <div className="studio-nav-group-title">
                  {visualCollapsed ? group.title.slice(0, 3) : group.title}
                </div>
                <ul className="studio-nav-group-items">
                  {group.items.map((item) => {
                    const active = isLinkActive(item.href);
                    const Icon = item.icon;
                    return (
                      <li key={item.href} className={`studio-nav-item ${active ? 'active' : ''}`}>
                        <Link
                          href={item.href}
                          aria-current={active ? 'page' : undefined}
                          title={visualCollapsed ? item.label : undefined}
                          onClick={onCloseMobile}
                        >
                          <span className="studio-nav-icon">
                            <Icon size={18} />
                          </span>
                          {!visualCollapsed && <span className="studio-nav-label">{item.label}</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="studio-sidebar-footer">
          <button
            type="button"
            className="studio-collapse-btn"
            onClick={onToggleCollapse}
            disabled={mobileOpen}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {visualCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            {!visualCollapsed && <span>Collapse Sidebar</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
