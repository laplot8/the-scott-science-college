// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ path: '/' }));
vi.mock('next/navigation', () => ({
  usePathname: () => state.path,
}));

import { Footer } from '@/components/layout/footer';

afterEach(cleanup);

beforeEach(() => {
  state.path = '/';
  vi.clearAllMocks();
});

it('renders public site-footer on public routes', () => {
  state.path = '/';
  const { container } = render(<Footer contact={null} />);
  expect(container.querySelector('.site-footer')).not.toBeNull();
});

it('renders public site-footer on academic and other public pages', () => {
  state.path = '/academics';
  const { container } = render(<Footer contact={null} />);
  expect(container.querySelector('.site-footer')).not.toBeNull();
});

it('completely unmounts and excludes footer on /studio login page', () => {
  state.path = '/studio';
  const { container } = render(<Footer contact={null} />);
  expect(container.querySelector('.site-footer')).toBeNull();
  expect(container.firstChild).toBeNull();
});

it('completely unmounts and excludes footer on nested authenticated /studio/* pages', () => {
  for (const studioPath of [
    '/studio/dashboard',
    '/studio/settings',
    '/studio/news',
    '/studio/gallery',
    '/studio/programs',
    '/studio/account',
    '/studio/inquiries',
    '/studio/support',
    '/studio/legal/privacy',
  ]) {
    state.path = studioPath;
    const { container } = render(<Footer contact={null} />);
    expect(container.querySelector('.site-footer')).toBeNull();
    expect(container.firstChild).toBeNull();
    cleanup();
  }
});
