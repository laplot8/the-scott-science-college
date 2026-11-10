// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
vi.mock('@/repositories/public-site', () => ({ getPublicSite: vi.fn() }));
vi.mock('@/repositories/source-media', () => ({ getSourceMedia: vi.fn() }));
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
import { getSourceMedia } from '@/repositories/source-media';
import { GalleryCard } from '@/components/ui/primitives';
import { homeSettingSchema } from '@/lib/content/contracts';
beforeEach(() => {
  vi.mocked(getSourceMedia).mockResolvedValue({
    laboratory: undefined,
    promotion: undefined,
    community: undefined,
    courtyard: undefined,
    campusEvent: undefined,
  });
});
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
it('groups both primary hero destinations with the introductory copy', async () => {
  vi.mocked(getPublicSite).mockResolvedValue(empty);
  const { container } = render(await Home());
  const actions = container.querySelector('.hero-copy .home-photo-actions')!;
  expect(actions.querySelectorAll('a')).toHaveLength(2);
  expect(screen.getByRole('link', { name: 'Explore Programs' }).getAttribute('href')).toBe(
    '/academics',
  );
  expect(container.querySelector('.home-task-rail')).toBeNull();
  expect(container.querySelector('.home-hero-stage .home-photo-actions')).toBeNull();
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
it('leads the home hero carousel with authentic campus photography over promotional artwork or the lab photo', async () => {
  const promo = { src: '/api/media/promo-1', alt: 'Promo', width: 1280, height: 854 };
  const lab = { src: '/api/media/lab-2', alt: 'Laboratory', width: 1332, height: 624 };
  const community = { src: '/api/media/community-3', alt: 'Students', width: 1280, height: 720 };
  const courtyard = { src: '/api/media/courtyard-4', alt: 'Courtyard', width: 1280, height: 720 };
  vi.mocked(getPublicSite).mockResolvedValue({ ...empty, hero: promo });
  vi.mocked(getSourceMedia).mockResolvedValue({
    promotion: promo,
    laboratory: lab,
    community,
    courtyard,
    campusEvent: undefined,
  });
  const { container } = render(await Home());
  const slides = container.querySelectorAll('.campus-slide');
  expect(slides).toHaveLength(3);
  const firstImg = slides[0]?.querySelector('img');
  expect(firstImg?.getAttribute('alt')).toBe(community.alt);
  expect(firstImg?.getAttribute('src')).toContain(encodeURIComponent(community.src));
  expect(firstImg?.getAttribute('src')).not.toContain(encodeURIComponent(promo.src));
  expect(slides[0]?.querySelector('.campus-slide-media')?.getAttribute('data-fit')).toBe('cover');
  expect(slides[1]?.querySelector('.campus-slide-media')?.getAttribute('data-fit')).toBe('contain');
  expect(screen.getByRole('button', { name: 'Pause slideshow' })).toBeTruthy();
  expect(screen.getAllByRole('button', { name: /^(Pause|Play) slideshow$/ })).toHaveLength(1);
});

it('uses a distinct campus fallback when the courtyard is already the first slide', async () => {
  const courtyard = { src: '/api/media/courtyard', alt: 'Courtyard', width: 1280, height: 720 };
  const event = { src: '/api/media/event', alt: 'Campus event', width: 1600, height: 1200 };
  const lab = { src: '/api/media/lab', alt: 'Lab', width: 1332, height: 624 };
  vi.mocked(getPublicSite).mockResolvedValue({ ...empty, hero: courtyard });
  vi.mocked(getSourceMedia).mockResolvedValue({
    laboratory: lab,
    promotion: undefined,
    community: undefined,
    courtyard,
    campusEvent: event,
  });
  const { container } = render(await Home());
  expect(
    [...container.querySelectorAll('.campus-slide')].map((slide) =>
      slide.getAttribute('aria-label'),
    ),
  ).toEqual(['1 of 3: Life at Scott', '2 of 3: Academics', '3 of 3: Campus life']);
});
