// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { AcademicProgramCard } from '@/components/sections/program-card';
import { ProgramCard } from '@/components/ui/primitives';
import { briefProgramDescription } from '@/lib/content/program-presentation';
afterEach(cleanup);

it('keeps program cards concise and image-free on both listing and home', () => {
  const item = {
    title: 'Example Science',
    slug: 'example-science',
    summary: 'A short subject introduction.',
    description: 'Long internal details.',
    category: 'intermediate',
    image: { src: '/unused.png', alt: 'Unused cover', width: 400, height: 300 },
  };
  const { container } = render(
    <>
      <AcademicProgramCard item={item} />
      <ProgramCard item={item} />
    </>,
  );
  expect(container.querySelectorAll('.program-card-brief')).toHaveLength(2);
  expect(container.querySelector('img, figure, details, dl, .card-media')).toBeNull();
  expect(screen.queryByText('Long internal details.')).toBeNull();
  for (const link of screen.getAllByRole('link'))
    expect(link.getAttribute('href')).toBe('/contact?program=example-science#inquiry');
});
it('retains editorial summaries while bounding long fallback content', () => {
  expect(briefProgramDescription({ title: 'ICS', summary: 'Reviewed new summary.' })).toBe(
    'Reviewed new summary.',
  );
  expect(briefProgramDescription({ title: 'ICS' })).toContain('Physics, Statistics or Economics');
  expect(
    briefProgramDescription({ title: 'Example', description: 'Short intro.\n\nLong detail.' }),
  ).toBe('Short intro.');
  expect(
    briefProgramDescription({ title: 'Example', summary: 'Subject '.repeat(60) }).length,
  ).toBeLessThanOrEqual(180);
});
