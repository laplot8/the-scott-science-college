/**
 * The Scott Science College — Public Website Navigation Architecture
 * Centralized, type-safe navigation definitions reused across desktop,
 * mobile drawer accordion, footer, and noscript fallback menus.
 */

export interface NavigationSubItem {
  label: string;
  href: string;
  description?: string;
  exact?: boolean;
}

export interface NavigationCategory {
  id: string;
  label: string;
  href?: string;
  items: NavigationSubItem[];
}

export const navigationCategories: NavigationCategory[] = [
  {
    id: 'about',
    label: 'About',
    href: '/about',
    items: [
      {
        label: 'About Scott',
        href: '/about',
        description: 'Discover the college story, approved campus facts and values.',
        exact: true,
      },
      {
        label: 'Faculty & Staff',
        href: '/faculty',
        description: 'Meet our qualified lecturers, professors, and academic leaders.',
      },
    ],
  },
  {
    id: 'news',
    label: 'News',
    href: '/news',
    items: [
      {
        label: 'News & Announcements',
        href: '/news',
        description: 'Official college notices, events, and academic updates.',
        exact: true,
      },
      {
        label: 'Career Opportunities',
        href: '/careers',
        description: 'Verified academic vacancies and career opportunities at Scott.',
      },
    ],
  },
  {
    id: 'help',
    label: 'Help',
    items: [
      {
        label: 'Frequently Asked Questions',
        href: '/faq',
        description: 'Searchable answers across admissions, academics, and campus life.',
      },
      {
        label: 'Report a Problem',
        href: '/report-a-problem',
        description: 'Submit website feedback or report an accessibility issue.',
      },
      {
        label: 'Privacy Policy',
        href: '/privacy',
        description: 'How we collect, store, and protect institutional information.',
      },
      {
        label: 'Terms of Use',
        href: '/terms',
        description: 'Official terms and acceptable use of the Scott College website.',
      },
    ],
  },
];

/**
 * Checks whether a given route matches an active category or link.
 */
export function isRouteActive(currentPath: string, targetHref: string): boolean {
  if (!currentPath) return false;
  const cleanCurrent = currentPath.split('#')[0].split('?')[0];
  const cleanTarget = targetHref.split('#')[0].split('?')[0];

  if (cleanTarget === '/') {
    return cleanCurrent === '/';
  }

  return cleanCurrent === cleanTarget || cleanCurrent.startsWith(`${cleanTarget}/`);
}

/**
 * Returns true if the category contains the current route or active child item.
 */
export function isCategoryActive(currentPath: string, category: NavigationCategory): boolean {
  if (!currentPath) return false;
  if (category.href && isRouteActive(currentPath, category.href)) {
    return true;
  }
  return category.items.some((item) => isRouteActive(currentPath, item.href));
}
