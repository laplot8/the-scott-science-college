// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('@/repositories/public-site', () => ({ getPublicSite: vi.fn() }));
vi.mock('@/repositories/source-media', () => ({ getSourceMedia: async () => ({}) }));
vi.mock('@/components/sections/faq-preview', () => ({ FaqPreview: () => null }));
vi.mock('@/lib/seo', () => ({ pageMetadata: () => ({}) }));
import Home from '@/app/(site)/page';
import { getPublicSite } from '@/repositories/public-site';
afterEach(cleanup);
const empty: Awaited<ReturnType<typeof getPublicSite>> = {
  unavailable: false,
  programs: [],
  news: [],
  notices: [],
  albums: [],
  people: [],
  contact: null,
  home: null,
  logo: undefined,
  hero: undefined,
  organization: null,
};
it('distinguishes a content service failure from photographs awaiting review', async () => {
  vi.mocked(getPublicSite).mockResolvedValue({ ...empty, unavailable: true });
  render(await Home());
  expect(
    screen.getByRole('heading', { name: 'Campus photographs are temporarily unavailable' }),
  ).toBeTruthy();
  expect(screen.queryByText(/Campus photographs will appear here after review/)).toBeNull();
});
it('retains honest review guidance when the approved collection is empty', async () => {
  vi.mocked(getPublicSite).mockResolvedValue(empty);
  render(await Home());
  expect(screen.getByText(/Campus photographs will appear here after review/)).toBeTruthy();
  expect(
    screen.queryByRole('heading', { name: 'Campus photographs are temporarily unavailable' }),
  ).toBeNull();
});
