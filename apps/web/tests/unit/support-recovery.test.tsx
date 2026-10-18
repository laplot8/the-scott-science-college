// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SupportFollowUp } from '@/components/sections/support-follow-up';
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it('withholds previously loaded ticket content during a failed refresh and rechecks restored pages', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        success: true,
        data: {
          subject: 'Private synthetic ticket',
          reference: 'SC-test',
          status: 'received',
          events: [],
        },
      }),
    )
    .mockResolvedValue(
      Response.json(
        {
          success: false,
          error: { code: 'VERIFICATION_REQUIRED', message: 'Use your private link again.' },
        },
        { status: 401 },
      ),
    );
  vi.stubGlobal('fetch', fetch);
  render(<SupportFollowUp />);
  await screen.findByRole('heading', { name: 'Private synthetic ticket' });
  fireEvent(window, new Event('pagehide'));
  await waitFor(() => expect(screen.queryByText('Private synthetic ticket')).toBeNull());
  fireEvent(window, new PageTransitionEvent('pageshow', { persisted: true }));
  await screen.findByText('Use your private link again.');
  expect(screen.queryByText('Private synthetic ticket')).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(2);
});
