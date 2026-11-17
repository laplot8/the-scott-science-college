'use client';
import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Menu, X, ChevronDown, ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useClientReady } from '@/components/ui/use-client-ready';
import { trapDialogFocus } from '@/components/ui/dialog-focus';
import { CollegeBrand } from './college-brand';
import type { ApprovedImage } from '@/repositories/media';
import {
  navigationCategories,
  isRouteActive,
  isCategoryActive,
} from '@/lib/navigation/site-navigation';

function NavigationPending() {
  const { pending } = useLinkStatus();
  return (
    <span className="sr-only" aria-live="polite">
      {pending ? 'Loading page…' : ''}
    </span>
  );
}

export function Header({ logo }: { logo?: ApprovedImage }) {
  const ready = useClientReady();
  const path = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const closeAllDropdowns = () => {
    if (typeof document !== 'undefined') {
      document
        .querySelectorAll<HTMLDetailsElement>('details.nav-dropdown, details.nav-menu-dropdown')
        .forEach((d) => {
          d.open = false;
        });
    }
  };

  const closeDrawer = () => {
    setMenuOpen(false);
    drawer.current?.close();
    toggle.current?.focus();
  };

  const openDrawer = () => {
    drawer.current?.showModal();
    setMenuOpen(true);
  };

  const toggleCategory = (id: string) => {
    startTransition(() => {
      setExpandedCategory((prev) => (prev === id ? null : id));
    });
  };

  const handleDropdownToggle = (e: React.SyntheticEvent<HTMLDetailsElement>) => {
    if (e.currentTarget.open) {
      const nav = e.currentTarget.closest('nav');
      if (nav) {
        nav
          .querySelectorAll<HTMLDetailsElement>('details.nav-dropdown, details.nav-menu-dropdown')
          .forEach((d) => {
            if (d !== e.currentTarget) d.open = false;
          });
      }
    }
  };

  const handleDropdownBlur = (e: React.FocusEvent<HTMLDetailsElement>) => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) {
      e.currentTarget.open = false;
    } else if (!e.relatedTarget) {
      const menu = e.currentTarget;
      requestAnimationFrame(() => {
        const focused = document.activeElement;
        if (focused && focused !== document.body && !menu.contains(focused)) {
          menu.open = false;
        }
      });
    }
  };

  const handleDropdownKeyDown = (e: React.KeyboardEvent<HTMLDetailsElement>) => {
    const controls = [...e.currentTarget.querySelectorAll<HTMLAnchorElement>('.dropdown-panel a')];
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      e.currentTarget.open = true;
      const index = controls.indexOf(document.activeElement as HTMLAnchorElement);
      const next =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? controls.length - 1
            : index < 0
              ? e.key === 'ArrowUp'
                ? controls.length - 1
                : 0
              : (index + (e.key === 'ArrowUp' ? -1 : 1) + controls.length) % controls.length;
      const target = controls[next];
      if (target) {
        target.focus();
        if (typeof requestAnimationFrame !== 'undefined') {
          requestAnimationFrame(() => target.focus());
        }
        if (typeof setTimeout !== 'undefined') {
          setTimeout(() => target.focus(), 0);
        }
      }
    }
    if (e.key === 'Escape') {
      e.currentTarget.open = false;
      const summary = e.currentTarget.querySelector('summary');
      if (summary) {
        summary.focus();
        if (typeof requestAnimationFrame !== 'undefined') {
          requestAnimationFrame(() => summary.focus());
        }
        if (typeof setTimeout !== 'undefined') {
          setTimeout(() => summary.focus(), 0);
        }
      }
    }
  };

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener('scroll', update, { passive: true });

    const resize = () => {
      if (toggle.current && getComputedStyle(toggle.current).display === 'none') {
        document.documentElement.style.overflow = '';
        drawer.current?.close();
      }
      closeAllDropdowns();
    };

    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node) {
        document
          .querySelectorAll<HTMLDetailsElement>(
            'nav details.nav-dropdown[open], nav details.nav-menu-dropdown[open]',
          )
          .forEach((menu) => {
            if (!menu.contains(event.target as Node)) {
              menu.open = false;
            }
          });
      }
    };

    window.addEventListener('resize', resize);
    document.addEventListener('pointerdown', outside);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', resize);
      document.removeEventListener('pointerdown', outside);
    };
  }, []);

  useEffect(() => {
    if (menuOpen) {
      document.documentElement.style.overflow = 'hidden';
    } else {
      document.documentElement.style.overflow = '';
    }
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, [menuOpen]);

  const [prevPath, setPrevPath] = useState(path);
  if (path !== prevPath) {
    setPrevPath(path);
    if (menuOpen) {
      setMenuOpen(false);
    }
  }

  useEffect(() => {
    drawer.current?.close();
    closeAllDropdowns();
  }, [path]);

  const active = (href: string) => isRouteActive(path, href);

  const item = (label: string, href: string, desc?: string) => (
    <Link
      key={href}
      href={href}
      prefetch={href === '/portal' ? false : undefined}
      aria-current={active(href) ? 'page' : undefined}
      onClick={() => {
        if (path === href) {
          closeDrawer();
          closeAllDropdowns();
        }
      }}
    >
      {desc ? (
        <>
          <span className="dropdown-item-title">{label}</span>
          <span className="dropdown-item-desc">{desc}</span>
        </>
      ) : (
        label
      )}
      <NavigationPending />
    </Link>
  );

  const aboutCat = navigationCategories.find((c) => c.id === 'about')!;
  const newsCat = navigationCategories.find((c) => c.id === 'news')!;
  const helpCat = navigationCategories.find((c) => c.id === 'help')!;

  return (
    <header
      className="site-header"
      data-enhanced={ready || undefined}
      data-scrolled={scrolled || undefined}
    >
      <div className="shell header-inner">
        <CollegeBrand logo={logo} />
        <nav className="desktop-nav" aria-label="Main">
          {item('Home', '/')}

          {/* About Dropdown */}
          <details
            className="nav-dropdown nav-menu-dropdown nav-dropdown-about"
            onToggle={handleDropdownToggle}
            onBlur={handleDropdownBlur}
            onKeyDown={handleDropdownKeyDown}
          >
            <summary tabIndex={0} className={isCategoryActive(path, aboutCat) ? 'active' : ''}>
              About
              <ChevronDown size={14} aria-hidden />
            </summary>
            <div className="dropdown-panel">
              {aboutCat.items.map((sub) => item(sub.label, sub.href, sub.description))}
            </div>
          </details>

          {/* Academics: direct clickable link */}
          {item('Academics', '/academics')}

          {/* Admissions: direct clickable link */}
          {item('Admissions', '/admissions')}

          {/* News & Updates Dropdown */}
          <details
            className="nav-dropdown nav-menu-dropdown nav-dropdown-news"
            onToggle={handleDropdownToggle}
            onBlur={handleDropdownBlur}
            onKeyDown={handleDropdownKeyDown}
          >
            <summary tabIndex={0} className={isCategoryActive(path, newsCat) ? 'active' : ''}>
              News
              <ChevronDown size={14} aria-hidden />
            </summary>
            <div className="dropdown-panel">
              {newsCat.items.map((sub) => item(sub.label, sub.href, sub.description))}
            </div>
          </details>

          {/* Direct Top-Level Links */}
          {item('Gallery', '/gallery')}
          {item('Contact', '/contact')}

          {/* Help & Policies Dropdown */}
          <details
            className="nav-dropdown nav-menu-dropdown nav-dropdown-help"
            onToggle={handleDropdownToggle}
            onBlur={handleDropdownBlur}
            onKeyDown={handleDropdownKeyDown}
          >
            <summary tabIndex={0} className={isCategoryActive(path, helpCat) ? 'active' : ''}>
              Help
              <ChevronDown size={14} aria-hidden />
            </summary>
            <div className="dropdown-panel dropdown-panel-right">
              {helpCat.items.map((sub) => item(sub.label, sub.href, sub.description))}
            </div>
          </details>
        </nav>

        {/* Distinct Portal Destination Button */}
        <Button asChild appearance="institutional" size="sm" className="desktop-admission">
          <Link
            href="/portal"
            prefetch={false}
            aria-current={active('/portal') ? 'page' : undefined}
          >
            Portal
            <ArrowUpRight size={16} aria-hidden />
          </Link>
        </Button>

        {/* Mobile Hamburger Trigger */}
        <Button
          ref={toggle}
          appearance="institutional"
          size="icon"
          className="menu-trigger"
          variant="outline"
          aria-label="Open menu"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={openDrawer}
        >
          <Menu size={22} aria-hidden />
        </Button>
      </div>

      {/* Accessible Responsive Mobile Navigation Drawer */}
      <dialog
        ref={drawer}
        id="mobile-navigation"
        className="mobile-drawer"
        aria-label="Main navigation"
        onKeyDown={trapDialogFocus}
        onClose={closeDrawer}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right) {
            closeDrawer();
          }
        }}
      >
        <div className="drawer-heading">
          <span className="brand-top">Explore Scott</span>
          <Button
            appearance="institutional"
            size="icon"
            variant="text"
            aria-label="Close menu"
            onClick={closeDrawer}
          >
            <X aria-hidden />
          </Button>
        </div>

        <nav aria-label="Mobile main">
          {item('Home', '/')}

          {/* About Accordion Group */}
          <div className="mobile-nav-group">
            <div className="mobile-nav-group-header">
              {item('About', '/about')}
              <button
                type="button"
                className="mobile-accordion-toggle"
                aria-expanded={expandedCategory === 'about'}
                aria-controls="mobile-accordion-about"
                aria-label="Toggle About submenu"
                onClick={() => toggleCategory('about')}
              >
                <ChevronDown size={18} aria-hidden />
              </button>
            </div>
            {expandedCategory === 'about' && (
              <div id="mobile-accordion-about" className="mobile-accordion-panel">
                {aboutCat.items.map((sub) => item(sub.label, sub.href))}
              </div>
            )}
          </div>

          {/* Direct Link: Academics */}
          {item('Academics', '/academics')}

          {/* Direct Link: Admissions */}
          {item('Admissions', '/admissions')}

          {/* News & Careers Accordion Group */}
          <div className="mobile-nav-group">
            <div className="mobile-nav-group-header">
              {item('News', '/news')}
              <button
                type="button"
                className="mobile-accordion-toggle"
                aria-expanded={expandedCategory === 'news'}
                aria-controls="mobile-accordion-news"
                aria-label="Toggle News submenu"
                onClick={() => toggleCategory('news')}
              >
                <ChevronDown size={18} aria-hidden />
              </button>
            </div>
            {expandedCategory === 'news' && (
              <div id="mobile-accordion-news" className="mobile-accordion-panel">
                {newsCat.items.map((sub) => item(sub.label, sub.href))}
              </div>
            )}
          </div>

          {/* Direct Link: Gallery */}
          {item('Gallery', '/gallery')}

          {/* Direct Link: Contact */}
          {item('Contact', '/contact')}

          {/* Help Expandable Group */}
          <div className="mobile-nav-group">
            <div className="mobile-nav-group-header">
              <button
                type="button"
                className="mobile-nav-group-button"
                aria-expanded={expandedCategory === 'help'}
                aria-controls="mobile-accordion-help"
                aria-label="Toggle Help submenu"
                onClick={() => toggleCategory('help')}
              >
                <span>Help</span>
                <ChevronDown size={18} aria-hidden />
              </button>
            </div>
            {expandedCategory === 'help' && (
              <div id="mobile-accordion-help" className="mobile-accordion-panel">
                {helpCat.items.map((sub) => item(sub.label, sub.href))}
              </div>
            )}
          </div>

          {/* Direct Link: Portal */}
          {item('Portal', '/portal')}
        </nav>

        <div className="drawer-footer">
          <p className="eyebrow">Begin your next chapter</p>
          <p>Explore your options. Ask your questions.</p>
          <Link
            className="text-link"
            href="/faq"
            onClick={() => {
              if (path === '/faq') closeDrawer();
            }}
          >
            Common questions <ArrowUpRight size={17} aria-hidden />
          </Link>
        </div>
      </dialog>

      {/* Accessible Fallback Navigation Without JavaScript */}
      <noscript>
        <style>{'.menu-trigger { display: none !important; }'}</style>
        <div className="shell nojs-navigation">
          <details>
            <summary>Explore Scott</summary>
            <nav aria-label="College navigation without JavaScript">
              <Link href="/">Home</Link>
              <div>
                <Link href="/about">
                  <strong>About</strong>
                </Link>
                {aboutCat.items.map((sub) => (
                  <Link key={sub.href} href={sub.href}>
                    {sub.label}
                  </Link>
                ))}
              </div>
              <Link href="/academics">Academics</Link>
              <Link href="/admissions">Admissions</Link>
              <div>
                <Link href="/news">
                  <strong>News</strong>
                </Link>
                {newsCat.items.map((sub) => (
                  <Link key={sub.href} href={sub.href}>
                    {sub.label}
                  </Link>
                ))}
              </div>
              <Link href="/gallery">Gallery</Link>
              <Link href="/contact">Contact</Link>
              <div>
                <strong>Help</strong>
                {helpCat.items.map((sub) => (
                  <Link key={sub.href} href={sub.href}>
                    {sub.label}
                  </Link>
                ))}
              </div>
              <Link href="/portal">Portal</Link>
            </nav>
          </details>
        </div>
      </noscript>
    </header>
  );
}
