// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Tabs, NoticeBanner, ToastProvider, useToast } from '@/components/ui/interactive';
import ErrorPage from '@/app/error';
import { contactSettingSchema } from '@/lib/content/contracts';
import Link from 'next/link';
afterEach(() => {
  cleanup();
  sessionStorage.clear();
});
it('returns announcement focus and persists dismissal per session', () => {
  render(
    <>
      <Link className="brand" href="/">
        Scott
      </Link>
      <NoticeBanner id="test" title="Test notice" body="Synthetic unit fixture" />
    </>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss announcement' }));
  expect(sessionStorage.getItem('notice-test')).toBe('1');
  expect(document.activeElement).toBe(screen.getByRole('link'));
  expect(screen.queryByText('Test notice')).toBeNull();
});
it('uses arrow keys to move selection and focus between tabs', () => {
  render(
    <Tabs
      items={[
        { label: 'First', content: 'Panel one' },
        { label: 'Second', content: 'Panel two' },
      ]}
    />,
  );
  fireEvent.keyDown(screen.getByRole('tab', { name: 'First' }), { key: 'ArrowRight' });
  expect(screen.getByRole('tab', { name: 'Second' }).getAttribute('aria-selected')).toBe('true');
  expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Second' }));
  expect(screen.getByRole('tabpanel').textContent).toBe('Panel two');
});
it('calls the actual Next retry callback from the error view', () => {
  const retry = vi.fn();
  render(<ErrorPage error={new Error('Synthetic private error')} retry={retry} />);
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(retry).toHaveBeenCalledOnce();
});
it('announces and dismisses a shared notification', () => {
  function Trigger() {
    const toast = useToast();
    return <button onClick={() => toast('Saved example', 'success')}>Save</button>;
  }
  render(
    <ToastProvider>
      <Trigger />
    </ToastProvider>,
  );
  fireEvent.click(screen.getByText('Save'));
  expect(screen.getByRole('status').textContent).toContain('Saved example');
  fireEvent.click(screen.getByLabelText('Dismiss notification'));
  expect(screen.queryByRole('status')).toBeNull();
});
it('rejects unsafe contact/social URLs before rendering links', () => {
  expect(
    contactSettingSchema.safeParse({ socials: [{ label: 'Unsafe', url: 'javascript:alert(1)' }] })
      .success,
  ).toBe(false);
});
