'use client';
import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Menu, X, ChevronDown, ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useClientReady } from '@/components/ui/use-client-ready';
import { trapDialogFocus } from '@/components/ui/dialog-focus';
import { CollegeBrand } from './college-brand';
import type { ApprovedImage } from '@/repositories/media';
const links = [
  ['Home', '/'],
  ['About', '/about'],
  ['News', '/news'],
  ['Gallery', '/gallery'],
  ['Contact', '/contact'],
] as const;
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
  const academics = useRef<HTMLDetailsElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener('scroll', update, { passive: true });
    const resize = () => {
      // Match the actual container/rem layout, including enlarged root text.
      if (toggle.current && getComputedStyle(toggle.current).display === 'none')
        drawer.current?.close();
      if (academics.current) academics.current.open = false;
    };
    const outside = (event: PointerEvent) => {
      const menu = academics.current;
      if (menu && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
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
    drawer.current?.close();
    if (academics.current) academics.current.open = false;
  }, [path]);
  const active = (href: string) => path === href || (href !== '/' && path.startsWith(`${href}/`));
  const item = (label: string, href: string) => (
    <Link
      key={href}
      href={href}
      prefetch={href === '/portal' ? false : undefined}
      aria-current={active(href) ? 'page' : undefined}
      onClick={() => {
        // Keep the clicked link mounted through Next's navigation handler.
        // The pathname effect closes menus after a different route commits.
        if (path === href) {
          drawer.current?.close();
          if (academics.current) academics.current.open = false;
        }
      }}
    >
      {label}
      <NavigationPending />
    </Link>
  );
  return (
    <header
      className="site-header"
      data-enhanced={ready || undefined}
      data-scrolled={scrolled || undefined}
    >
      <div className="shell header-inner">
        <CollegeBrand logo={logo} />
        <nav className="desktop-nav" aria-label="Main">
          {item(...links[0])}
          {item(...links[1])}
          <details
            ref={academics}
            className="nav-dropdown"
            onBlur={(e) => {
              // WebKit can report null when a pointer selects an inner link.
              // Outside pointer dismissal is handled separately so the click can finish.
              if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
                e.currentTarget.open = false;
              else if (!e.relatedTarget) {
                const menu = e.currentTarget;
                requestAnimationFrame(() => {
                  const focused = document.activeElement;
                  if (focused && focused !== document.body && !menu.contains(focused))
                    menu.open = false;
                });
              }
            }}
            onKeyDown={(e) => {
              const controls = [
                ...e.currentTarget.querySelectorAll<HTMLAnchorElement>('.dropdown-panel a'),
              ];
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
                        : (index + (e.key === 'ArrowUp' ? -1 : 1) + controls.length) %
                          controls.length;
                controls[next]?.focus();
              }
              if (e.key === 'Escape') {
                e.currentTarget.open = false;
                e.currentTarget.querySelector('summary')?.focus();
              }
            }}
          >
            <summary className={active('/academics') || active('/faculty') ? 'active' : ''}>
              Academics
              <ChevronDown size={14} aria-hidden />
            </summary>
            <div className="dropdown-panel">
              {item('Explore programs', '/academics')}
              {item('Meet the faculty', '/faculty')}
            </div>
          </details>
          {links.slice(2).map(([label, href]) => item(label, href))}
        </nav>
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
          onClick={() => {
            drawer.current?.showModal();
            setMenuOpen(true);
          }}
        >
          <Menu size={22} aria-hidden />
        </Button>
      </div>
      <dialog
        ref={drawer}
        id="mobile-navigation"
        className="mobile-drawer"
        aria-label="Main navigation"
        onKeyDown={trapDialogFocus}
        onClose={() => {
          setMenuOpen(false);
          toggle.current?.focus();
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right) event.currentTarget.close();
        }}
      >
        <div className="drawer-heading">
          <span className="brand-top">Explore Scott</span>
          <Button
            appearance="institutional"
            size="icon"
            variant="text"
            aria-label="Close menu"
            onClick={() => drawer.current?.close()}
          >
            <X aria-hidden />
          </Button>
        </div>
        <nav aria-label="Mobile main">
          {links.slice(0, 2).map(([label, href]) => item(label, href))}
          {item('Academics', '/academics')}
          {item('Faculty', '/faculty')}
          {links.slice(2).map(([label, href]) => item(label, href))}
          {item('Admissions', '/admissions')}
          {item('Portal', '/portal')}
        </nav>
        <div className="drawer-footer">
          <p className="eyebrow">Begin your next chapter</p>
          <p>Explore your options. Ask your questions.</p>
          <Link
            className="text-link"
            href="/faq"
            onClick={() => {
              if (path === '/faq') drawer.current?.close();
            }}
          >
            Common questions <ArrowUpRight size={17} aria-hidden />
          </Link>
        </div>
      </dialog>
      <noscript>
        <style>{'.menu-trigger { display: none !important; }'}</style>
        <div className="shell nojs-navigation">
          <details>
            <summary>Explore Scott</summary>
            <nav aria-label="College navigation without JavaScript">
              {[
                ...links,
                ['Academics', '/academics'],
                ['Faculty', '/faculty'],
                ['Admissions', '/admissions'],
                ['Portal', '/portal'],
              ].map(([label, href]) => (
                <a key={href} href={href}>
                  {label}
                </a>
              ))}
            </nav>
          </details>
        </div>
      </noscript>
    </header>
  );
}
