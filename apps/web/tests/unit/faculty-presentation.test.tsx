// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { LeadershipProfileGrid } from '@/components/sections/leadership-profile';
import {
  compareFacultyProfiles,
  facultyDisplayText,
  facultyPortraitPosition,
} from '@/lib/content/faculty-presentation';
import { CardMedia } from '@/components/ui/card-media';
import { PersonCard } from '@/components/ui/primitives';

afterEach(cleanup);

it('keeps leadership together before alphabetical staff pagination', () => {
  const profiles = [
    { title: 'A Teacher' },
    { title: 'Z Director', group: 'board' },
    { title: 'B Coordinator', group: 'coordination' },
    { title: 'Y Director', group: 'board' },
    { title: 'C Administrator', group: 'administration' },
  ];
  expect(profiles.sort(compareFacultyProfiles).map((p) => p.title)).toEqual([
    'Y Director',
    'Z Director',
    'C Administrator',
    'B Coordinator',
    'A Teacher',
  ]);
});

it('corrects known source capitalization without changing other names or credentials', () => {
  expect(facultyDisplayText('Akasha BAshir')).toBe('Akasha Bashir');
  expect(facultyDisplayText('BS MAth')).toBe('BS Math');
  expect(facultyDisplayText('Director of I.T')).toBe('Director of IT');
  expect(facultyDisplayText('Unfamiliar Name')).toBe('Unfamiliar Name');
});

it('keeps reviewed face focal points when tall photos are cropped into a fixed frame', () => {
  expect(facultyPortraitPosition('Hifza Dar')).toBe('50% 15%');
  expect(facultyPortraitPosition('Rimsha Ashraf')).toBe('50% 30%');
  expect(facultyPortraitPosition('Saba Ashraf Bhatti')).toBe('50% 45%');
  expect(facultyPortraitPosition('Example Person')).toBe('50% 0%');
});

it('keeps real and missing portraits in one grid with labeled default avatars', () => {
  const { container } = render(
    <LeadershipProfileGrid
      profiles={[
        {
          title: 'Photo Teacher',
          slug: 'photo-teacher',
          position: 'Lecturer',
          qualifications: ['BS Science'],
          image: { src: '/portrait.webp', alt: 'Old label', width: 300, height: 400 },
        },
        {
          title: 'Text Teacher',
          slug: 'text-teacher',
          position: 'Faculty member',
          department: 'Faculty',
          qualifications: [],
        },
        { title: 'Staff Member', slug: 'staff-member', position: 'Clerk', qualifications: [] },
      ]}
    />,
  );
  expect(container.querySelectorAll('.directory-grid article')).toHaveLength(3);
  expect(container.querySelector('.directory-text-grid')).toBeNull();
  expect(container.querySelectorAll('.card-media')).toHaveLength(3);
  expect(screen.getByRole('img', { name: 'Default profile image: Text Teacher' })).toBeTruthy();
  expect(screen.getByRole('img', { name: 'Default profile image: Staff Member' })).toBeTruthy();
  expect(screen.queryByText('Faculty member')).toBeNull();
  expect(screen.queryByText('Faculty')).toBeNull();
  expect(screen.getByText('Clerk')).toBeTruthy();
  expect(screen.getByRole('img', { name: 'Photo Teacher' })).toBeTruthy();
});

it('uses the same default avatar on homepage people cards and explicit placeholders for other missing covers', () => {
  const { container } = render(
    <>
      <PersonCard item={{ title: 'Example Person', slug: 'example' }} />
      <CardMedia kind="program" title="Example Program" />
      <CardMedia kind="news" title="Example News" />
      <CardMedia kind="gallery" title="Example Album" />
    </>,
  );
  expect(screen.getByRole('img', { name: 'Default profile image: Example Person' })).toBeTruthy();
  expect(screen.getByRole('img', { name: 'Program information: Example Program' })).toBeTruthy();
  expect(screen.getByRole('img', { name: 'College news: Example News' })).toBeTruthy();
  expect(
    screen.getByRole('img', { name: 'Gallery photograph unavailable: Example Album' }),
  ).toBeTruthy();
  expect(container.querySelectorAll('.card-media-placeholder')).toHaveLength(4);
  expect(container.querySelector('.card-media-person img')?.getAttribute('src')).toBe(
    '/images/profile-placeholder.webp',
  );
});
