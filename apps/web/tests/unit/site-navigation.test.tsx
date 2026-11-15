// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import {
  navigationCategories,
  isRouteActive,
  isCategoryActive,
} from '@/lib/navigation/site-navigation';

describe('Site Navigation Architecture', () => {
  it('defines the streamlined public dropdown navigation categories', () => {
    const categoryIds = navigationCategories.map((c) => c.id);
    expect(categoryIds).toEqual(['about', 'news', 'help']);
  });

  it('contains valid, accessible sub-items for every dropdown category', () => {
    for (const category of navigationCategories) {
      expect(category.label).toBeTruthy();
      expect(category.items.length).toBeGreaterThan(0);
      for (const item of category.items) {
        expect(item.label).toBeTruthy();
        expect(item.href).toMatch(/^\/(?:[a-z0-9#/-]+|\?[a-z0-9=]+)*$/);
        expect(item.description).toBeTruthy();
      }
    }
  });

  it('configures About with exactly two items and Help with exactly four items', () => {
    const aboutCat = navigationCategories.find((c) => c.id === 'about')!;
    const newsCat = navigationCategories.find((c) => c.id === 'news')!;
    const helpCat = navigationCategories.find((c) => c.id === 'help')!;

    // About has exactly two items
    expect(aboutCat.items).toHaveLength(2);
    expect(aboutCat.items.map((i) => i.href)).toEqual(['/about', '/faculty']);
    expect(aboutCat.items.map((i) => i.label)).toEqual(['About Scott', 'Faculty & Staff']);

    // News preserves existing items
    expect(newsCat.items).toHaveLength(2);
    expect(newsCat.items.map((i) => i.href)).toEqual(['/news', '/careers']);

    // Help has exactly four items; Contact Us is removed
    expect(helpCat.items).toHaveLength(4);
    expect(helpCat.items.map((i) => i.href)).toEqual([
      '/faq',
      '/report-a-problem',
      '/privacy',
      '/terms',
    ]);
    expect(helpCat.items.some((i) => i.href === '/contact')).toBe(false);
  });

  it('correctly computes route active status', () => {
    // Root exact match
    expect(isRouteActive('/', '/')).toBe(true);
    expect(isRouteActive('/about', '/')).toBe(false);

    // Section match
    expect(isRouteActive('/about', '/about')).toBe(true);
    expect(isRouteActive('/about/history', '/about')).toBe(true);
    expect(isRouteActive('/academics', '/about')).toBe(false);
    expect(isRouteActive('/academics', '/academics')).toBe(true);
    expect(isRouteActive('/admissions', '/admissions')).toBe(true);
    expect(isRouteActive('/contact', '/contact')).toBe(true);

    // Query/hash parameter stripping
    expect(isRouteActive('/academics?category=intermediate', '/academics')).toBe(true);
    expect(isRouteActive('/about#story', '/about')).toBe(true);
    expect(isRouteActive('/faq?category=admissions', '/faq')).toBe(true);
  });

  it('correctly computes category active status without activating Help on /contact', () => {
    const aboutCat = navigationCategories.find((c) => c.id === 'about')!;
    const helpCat = navigationCategories.find((c) => c.id === 'help')!;

    expect(isCategoryActive('/about', aboutCat)).toBe(true);
    expect(isCategoryActive('/faculty', aboutCat)).toBe(true);
    expect(isCategoryActive('/contact', aboutCat)).toBe(false);

    // Help must NOT activate on /contact
    expect(isCategoryActive('/contact', helpCat)).toBe(false);
    // Help activates on its own items
    expect(isCategoryActive('/faq', helpCat)).toBe(true);
    expect(isCategoryActive('/faq?category=admissions', helpCat)).toBe(true);
    expect(isCategoryActive('/report-a-problem', helpCat)).toBe(true);
    expect(isCategoryActive('/privacy', helpCat)).toBe(true);
    expect(isCategoryActive('/terms', helpCat)).toBe(true);
  });
});
