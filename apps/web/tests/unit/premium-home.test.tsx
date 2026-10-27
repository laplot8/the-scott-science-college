// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('@/repositories/public-site', () => ({ getPublicSite: vi.fn() }));
vi.mock('@/repositories/source-media', () => ({ getSourceMedia: async () => ({}) }));
vi.mock('@/components/sections/faq-preview', () => ({ FaqPreview: () => null }));
vi.mock('@/lib/seo', () => ({ pageMetadata: () => ({}) }));
vi.mock('@/components/ui/card-media', () => ({
  CardMedia: () => (
    <div className="image-fallback">
      <button type="button">Retry image</button>
    </div>
  ),
}));
import Home from '@/app/(site)/page';
import { getPublicSite } from '@/repositories/public-site';
import { GalleryCard } from '@/components/ui/primitives';
import { homeSettingSchema } from '@/lib/content/contracts';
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
it('moves the two actions after the photographic experience and removes the redundant rail', async () => {
  vi.mocked(getPublicSite).mockResolvedValue(empty);
  const { container } = render(await Home());
  expect(container.querySelector('.hero-copy a')).toBeNull();
  const actions = container.querySelector('.home-photo-actions')!;
  expect(actions.querySelectorAll('a')).toHaveLength(2);
  expect(screen.getByRole('link', { name: 'Explore Programs' }).getAttribute('href')).toBe(
    '/academics',
  );
  expect(container.querySelector('.home-task-rail')).toBeNull();
  expect(container.querySelector('.home-hero-stage')?.lastElementChild).toBe(actions);
  expect(screen.getByRole('link', { name: 'Contact Scott' }).getAttribute('href')).toBe('/contact');
});
it('preserves all approved introduction and feature wording inside one story section', async () => {
  const home = homeSettingSchema.parse({
    introduction: 'ISOLATED TEST: retained approved introduction.',
    features: [
      {
        title: 'ISOLATED TEST guidance',
        description: 'ISOLATED TEST: confirm criteria and availability.',
      },
    ],
  });
  vi.mocked(getPublicSite).mockResolvedValue({ ...empty, home });
  const { container } = render(await Home());
  const story = container.querySelector('.home-story')!;
  expect(story.textContent).toContain(home.introduction);
  expect(story.textContent).toContain(home.features[0]!.description);
  expect(story.querySelector('a[href="/about"]')).not.toBeNull();
  expect(story.querySelector('a[href="/about#environment"]')).not.toBeNull();
  expect(container.querySelector('.home-introduction')).toBeNull();
});
it('omits only an available empty News preview, retaining real published and outage states', async () => {
  vi.mocked(getPublicSite).mockResolvedValue(empty);
  const first = render(await Home());
  expect(first.container.querySelector('.home-news')).toBeNull();
  first.unmount();
  vi.mocked(getPublicSite).mockResolvedValue({
    ...empty,
    news: [{ slug: 'isolated-news', title: 'ISOLATED TEST news' }],
  });
  const populated = render(await Home());
  expect(
    populated.container.querySelector('.home-news a[href="/news/isolated-news"]'),
  ).not.toBeNull();
  populated.unmount();
  vi.mocked(getPublicSite).mockResolvedValue({ ...empty, unavailable: true });
  render(await Home());
  expect(screen.getByRole('heading', { name: 'Updates are temporarily unavailable' })).toBeTruthy();
});
it('keeps editorial navigation as one real link without nesting image retry controls', () => {
  const { container } = render(
    <GalleryCard item={{ slug: 'isolated-album', title: 'ISOLATED TEST album' }} />,
  );
  const link = screen.getByRole('link', { name: 'ISOLATED TEST album' });
  expect(link.getAttribute('href')).toBe('/gallery/isolated-album');
  expect(container.querySelectorAll('a')).toHaveLength(1);
  expect(link.querySelector('button')).toBeNull();
  expect(screen.getByRole('button', { name: 'Retry image' }).closest('a')).toBeNull();
});
