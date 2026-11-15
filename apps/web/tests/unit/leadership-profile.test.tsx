// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
// Standalone SSR does not get Next's loaderFile injection. Use the unchanged
// production loader so isolated images traverse the real permission-checked API.
vi.mock('next/image', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/image')>();
  const { default: loader } = await import('@/lib/media/image-loader');
  const Image = actual.default;
  return {
    ...actual,
    default: (props: React.ComponentProps<typeof Image>) => (
      <Image {...props} alt={props.alt} loader={loader} />
    ),
  };
});
import { LeadershipProfile, LeadershipProfileGrid } from '@/components/sections/leadership-profile';
type Profile = Parameters<typeof LeadershipProfile>[0]['profile'];
afterEach(cleanup);
const fixture: Profile = {
  title: 'Layout fixture — not a college person',
  slug: 'layout-fixture',
  position: 'Faculty member',
  qualifications: [],
};

it('uses the requested semantic heading without introducing a click affordance', () => {
  const { container } = render(
    <LeadershipProfile profile={fixture} variant="director" headingLevel="h4" />,
  );
  expect(screen.getByRole('heading', { level: 4, name: fixture.title })).toBeTruthy();
  expect(container.querySelector('article')?.classList.contains('people-profile--director')).toBe(
    true,
  );
  expect(container.querySelector('article')?.hasAttribute('tabindex')).toBe(false);
  expect(container.querySelector('a, button, [role="button"]')).toBeNull();
});
it('preserves supplied ordering and content across the shared group variants', () => {
  const { container } = render(
    <LeadershipProfileGrid
      variant="coordinator"
      headingLevel="h4"
      profiles={[{ ...fixture, title: 'Second supplied name', slug: 'second' }, fixture]}
    />,
  );
  expect(container.querySelector('.people-grid--coordinator')).toBeTruthy();
  expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual([
    'Second supplied name',
    fixture.title,
  ]);
});
it('retains real media URLs and accessible person labels without a replacement photograph', () => {
  render(
    <LeadershipProfile
      profile={{
        ...fixture,
        image: {
          src: '/api/media/aaaaaaaaaaaaaaaaaaaaaaaa',
          alt: 'Existing media label',
          width: 244,
          height: 294,
        },
      }}
      variant="coordinator"
    />,
  );
  const image = screen.getByRole('img', { name: fixture.title });
  expect(image.getAttribute('src')).toContain('api');
  expect(image.getAttribute('src')?.replaceAll('%2F', '/')).toContain(
    '/api/media/aaaaaaaaaaaaaaaaaaaaaaaa',
  );
  expect(screen.queryByText('Photo unavailable')).toBeNull();
});
it('keeps the approved neutral placeholder explicit and omits unsupported default roles', () => {
  render(<LeadershipProfile profile={{ ...fixture, department: 'Faculty' }} />);
  expect(screen.getByRole('img', { name: `Default profile image: ${fixture.title}` })).toBeTruthy();
  expect(screen.getByText('Photo unavailable')).toBeTruthy();
  expect(screen.queryByText('Faculty member')).toBeNull();
  expect(screen.queryByText('Faculty')).toBeNull();
  const image = document.querySelector('img')!;
  expect(image.getAttribute('src')).toBe('/images/profile-placeholder.webp');
  expect(image.getAttribute('width')).toBe('64');
  expect(image.getAttribute('height')).toBe('64');
});
it('keeps supplied long text, department and qualifications intact without inventing a biography or year', () => {
  const qualification =
    'Layout-only qualification string with deliberately long text; not an institutional claim.';
  const { container } = render(
    <LeadershipProfile
      profile={{
        ...fixture,
        position: 'Test role, not an appointment',
        department: 'Test department',
        qualifications: [qualification],
      }}
      variant="administration"
    />,
  );
  expect(screen.getByText(qualification)).toBeTruthy();
  expect(screen.getByText('Test department')).toBeTruthy();
  expect(container.textContent).not.toContain('Appointed');
  expect(container.querySelector('.profile-description')).toBeNull();
});
