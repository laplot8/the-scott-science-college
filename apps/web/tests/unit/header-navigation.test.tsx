// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const state = vi.hoisted(() => ({ path: '/' }));
vi.mock('next/navigation', () => ({
  usePathname: () => state.path,
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    prefetch: _prefetch,
    ...rest
  }: {
    children: React.ReactNode;
    href: string;
    prefetch?: boolean;
    [key: string]: unknown;
  }) => {
    void _prefetch;
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  },
  useLinkStatus: () => ({ pending: false }),
}));

import { Header } from '@/components/layout/header';

afterEach(cleanup);

beforeEach(() => {
  cleanup();
  state.path = '/';
  vi.clearAllMocks();

  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});

describe('Header Navigation Cleanup', () => {
  it('renders desktop navbar with correct direct links and dropdowns', () => {
    state.path = '/';
    const { container } = render(<Header />);
    const nav = container.querySelector('.desktop-nav')!;
    expect(nav).not.toBeNull();

    // Academics and Admissions must be direct clickable links, not dropdown summaries
    const academicsLink = nav.querySelector('a[href="/academics"]')!;
    expect(academicsLink).not.toBeNull();
    expect(academicsLink.textContent).toContain('Academics');

    const admissionsLink = nav.querySelector('a[href="/admissions"]')!;
    expect(admissionsLink).not.toBeNull();
    expect(admissionsLink.textContent).toContain('Admissions');

    // Contact must be a direct clickable link
    const contactLink = nav.querySelector('a[href="/contact"]')!;
    expect(contactLink).not.toBeNull();
    expect(contactLink.textContent).toContain('Contact');

    // Dropdowns are About, News, Help
    const summaries = Array.from(nav.querySelectorAll('summary')).map((s) => s.textContent?.trim());
    expect(summaries).toContain('About');
    expect(summaries).toContain('News');
    expect(summaries).toContain('Help');
    expect(summaries).not.toContain('Academics');
    expect(summaries).not.toContain('Admissions');
  });

  it('About dropdown contains ONLY About Scott and Faculty & Staff', () => {
    state.path = '/';
    const { container } = render(<Header />);
    const aboutDropdown = container.querySelector('.nav-dropdown-about');
    expect(aboutDropdown).not.toBeNull();

    const links = Array.from(aboutDropdown!.querySelectorAll('.dropdown-panel a')).map((a) => ({
      href: a.getAttribute('href'),
      title: a.querySelector('.dropdown-item-title')?.textContent?.trim(),
    }));

    expect(links).toEqual([
      { href: '/about', title: 'About Scott' },
      { href: '/faculty', title: 'Faculty & Staff' },
    ]);

    // Redundant entries removed
    const allText = aboutDropdown!.textContent || '';
    expect(allText).not.toContain('Our Story');
    expect(allText).not.toContain('Mission & Vision');
    expect(allText).not.toContain('Academic Environment');
    expect(allText).not.toContain('Leadership');
  });

  it('Help dropdown contains ONLY four items and excludes Contact Us', () => {
    state.path = '/';
    const { container } = render(<Header />);
    const helpDropdown = container.querySelector('.nav-dropdown-help');
    expect(helpDropdown).not.toBeNull();

    const links = Array.from(helpDropdown!.querySelectorAll('.dropdown-panel a')).map((a) => ({
      href: a.getAttribute('href'),
      title: a.querySelector('.dropdown-item-title')?.textContent?.trim(),
    }));

    expect(links).toEqual([
      { href: '/faq', title: 'Frequently Asked Questions' },
      { href: '/report-a-problem', title: 'Report a Problem' },
      { href: '/privacy', title: 'Privacy Policy' },
      { href: '/terms', title: 'Terms of Use' },
    ]);

    expect(helpDropdown!.textContent).not.toContain('Contact Us');
  });

  it('Help dropdown does NOT activate on /contact', () => {
    state.path = '/contact';
    const { container } = render(<Header />);
    const helpSummary = container.querySelector('.nav-dropdown-help summary');
    expect(helpSummary?.classList.contains('active')).toBe(false);

    // Standalone Contact link must be active
    const nav = container.querySelector('.desktop-nav')!;
    const contactLink = nav.querySelector('a[href="/contact"]');
    expect(contactLink?.getAttribute('aria-current')).toBe('page');
  });

  it('Admissions and Academics links activate on their respective routes', () => {
    state.path = '/academics';
    const { container, rerender } = render(<Header />);
    const nav = container.querySelector('.desktop-nav')!;
    const academicsLink = nav.querySelector('a[href="/academics"]');
    expect(academicsLink?.getAttribute('aria-current')).toBe('page');

    state.path = '/admissions';
    rerender(<Header />);
    const admissionsLink = nav.querySelector('a[href="/admissions"]');
    expect(admissionsLink?.getAttribute('aria-current')).toBe('page');
  });

  it('Mobile drawer has direct links for Academics and Admissions, and no redundant standalone Faculty link', () => {
    state.path = '/';
    const { container } = render(<Header />);
    const mobileNav = container.querySelector('nav[aria-label="Mobile main"]');
    expect(mobileNav).not.toBeNull();

    // Academics and Admissions are direct links
    const mobileAcademics = mobileNav!.querySelector('a[href="/academics"]');
    expect(mobileAcademics).not.toBeNull();

    const mobileAdmissions = mobileNav!.querySelector('a[href="/admissions"]');
    expect(mobileAdmissions).not.toBeNull();

    // Standalone Faculty link removed from mobile drawer
    const standaloneFaculty = Array.from(mobileNav!.children).filter(
      (child) => child.tagName === 'A' && child.getAttribute('href') === '/faculty',
    );
    expect(standaloneFaculty).toHaveLength(0);

    // Accordions exist for About, News, Help only
    expect(mobileNav!.querySelector('[aria-controls="mobile-accordion-about"]')).not.toBeNull();
    expect(mobileNav!.querySelector('[aria-controls="mobile-accordion-news"]')).not.toBeNull();
    expect(mobileNav!.querySelector('[aria-controls="mobile-accordion-help"]')).not.toBeNull();
    expect(mobileNav!.querySelector('[aria-controls="mobile-accordion-academics"]')).toBeNull();
    expect(mobileNav!.querySelector('[aria-controls="mobile-accordion-admissions"]')).toBeNull();
  });
});
