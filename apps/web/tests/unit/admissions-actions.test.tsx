// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
vi.mock('@/repositories/admissions', () => ({ getAdmissions: vi.fn() }));
vi.mock('@/repositories/source-media', () => ({ getSourceMedia: async () => ({}) }));
vi.mock('@/lib/seo', () => ({ pageMetadata: () => ({}) }));
vi.mock('@/lib/env', () => ({ env: () => ({ APP_URL: 'http://localhost:3000' }) }));
vi.mock('@/components/sections/reactive-collection', () => ({
  ReactiveCollection: ({ children }: { children: ReactNode }) => children,
}));
import Admissions from '@/app/(site)/admissions/page';
import { getAdmissions, type PublicAdmissions } from '@/repositories/admissions';
import { admissionsContentSchema } from '@/lib/content/admissions';
import { programDraftSchema } from '@/lib/content/programs';

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const program = {
  ...programDraftSchema.parse({
    title: 'Unit fixture program',
    slug: 'unit-fixture-program',
    category: 'intermediate',
    intakeStatus: 'open',
  }),
  category: 'intermediate' as const,
  image: undefined,
  updatedAt: '2026-10-19T00:00:00Z',
};
function data(status: PublicAdmissions['status'], enabled: boolean): PublicAdmissions {
  return {
    status,
    content: admissionsContentSchema.parse({
      applicationPolicy: {
        enabled,
        revision: 'Unit fixture policy',
        privacyNotice:
          'Unit fixture privacy text for rendering tests only; no real data is collected.',
        guardianConsent:
          'Unit fixture guardian text for rendering tests only; no real consent is recorded.',
      },
    }),
    programs: [program],
    image: undefined,
  };
}
it.each([
  ['unknown', false],
  ['unknown', true],
  ['closed', true],
  ['open', false],
] as const)('leads with guidance for %s intake and policy enabled=%s', async (status, enabled) => {
  vi.mocked(getAdmissions).mockResolvedValue(data(status, enabled));
  render(await Admissions({ searchParams: Promise.resolve({ program: program.slug }) }));
  const actions = within(screen.getByRole('group', { name: 'Admissions actions' }));
  expect(actions.getAllByRole('link')[0]).toBe(
    actions.getByRole('link', { name: 'Get admissions guidance' }),
  );
  expect(actions.getByRole('link', { name: 'Get admissions guidance' }).getAttribute('href')).toBe(
    '/contact?program=unit-fixture-program#inquiry',
  );
  expect(
    actions.getByRole('link', { name: 'Check application availability' }).getAttribute('href'),
  ).toBe('/admissions/apply?program=unit-fixture-program');
  expect(actions.queryByRole('link', { name: 'Apply Online' })).toBeNull();
  expect(
    actions.getByRole('link', { name: 'Follow up on an application' }).getAttribute('href'),
  ).toBe('/admissions/track');
  expect(screen.getByText(/Online applications are currently unavailable/)).toBeTruthy();
});
it('does not advertise online applications without an open program', async () => {
  vi.mocked(getAdmissions).mockResolvedValue({
    ...data('open', true),
    programs: [{ ...program, intakeStatus: 'closed' }],
  });
  render(await Admissions({ searchParams: Promise.resolve({}) }));
  expect(
    within(screen.getByRole('group', { name: 'Admissions actions' })).queryByRole('link', {
      name: 'Apply Online',
    }),
  ).toBeNull();
});
it('retains the application action when all existing application gates are available', async () => {
  vi.mocked(getAdmissions).mockResolvedValue(data('open', true));
  render(await Admissions({ searchParams: Promise.resolve({ program: program.slug }) }));
  const actions = within(screen.getByRole('group', { name: 'Admissions actions' }));
  expect(actions.getAllByRole('link')[0]).toBe(actions.getByRole('link', { name: 'Apply Online' }));
  expect(actions.getByRole('link', { name: 'Apply Online' }).getAttribute('href')).toBe(
    '/admissions/apply?program=unit-fixture-program',
  );
  expect(actions.getByRole('link', { name: 'Get admissions guidance' })).toBeTruthy();
  expect(screen.queryByText(/Online applications are currently unavailable/)).toBeNull();
});
it('retains guidance during a content outage without claiming intake availability', async () => {
  vi.mocked(getAdmissions).mockRejectedValue(new Error('Unit fixture outage'));
  render(await Admissions({ searchParams: Promise.resolve({}) }));
  expect(screen.getByRole('link', { name: 'Get admissions guidance' }).getAttribute('href')).toBe(
    '/contact?category=admissions#inquiry',
  );
  const actions = within(screen.getByRole('group', { name: 'Admissions actions' }));
  expect(actions.getAllByRole('link')[0]).toBe(
    actions.getByRole('link', { name: 'Get admissions guidance' }),
  );
  expect(actions.queryByRole('link', { name: 'Apply Online' })).toBeNull();
  expect(screen.getByText(/Application availability cannot be checked right now/)).toBeTruthy();
  expect(screen.queryByText(/Online applications are currently unavailable/)).toBeNull();
});

it('renders the elegant View Admission FAQs link pointing to /faq?category=admissions at the bottom of the page', async () => {
  vi.mocked(getAdmissions).mockResolvedValue(data('open', true));
  render(await Admissions({ searchParams: Promise.resolve({}) }));
  const faqLink = screen.getByRole('link', { name: /View Admission FAQs/i });
  expect(faqLink).toBeTruthy();
  expect(faqLink.getAttribute('href')).toBe('/faq?category=admissions');
  expect(screen.getByText(/Have questions about admissions\?/i)).toBeTruthy();
});
