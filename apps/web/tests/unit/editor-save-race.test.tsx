// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { EditorChanges } from '@/components/layout/editor-changes';
import { clientFetch } from '@/lib/client-request';
vi.mock('next/navigation', () => ({ usePathname: () => '/studio/settings' }));
const { confirm } = vi.hoisted(() => ({ confirm: vi.fn(async () => false) }));
vi.mock('@/components/ui/confirmation-provider', () => ({ useConfirmation: () => confirm }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function Editor() {
  return (
    <EditorChanges>
      <form>
        <input aria-label="Draft title" />
      </form>
    </EditorChanges>
  );
}
it('keeps later edits dirty when an earlier successful save finishes', async () => {
  let complete!: (response: Response) => void;
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          complete = resolve;
        }),
    ),
  );
  render(<Editor />);
  fireEvent.change(screen.getByLabelText('Draft title'), { target: { value: 'First revision' } });
  const request = clientFetch('/api/editor/settings', { method: 'POST' });
  fireEvent.change(screen.getByLabelText('Draft title'), {
    target: { value: 'Newer unsaved revision' },
  });
  await act(async () => {
    complete(Response.json({ success: true, data: {} }));
    await request;
  });
  expect(screen.getByText(/Unsaved changes/)).toBeTruthy();
  expect((screen.getByLabelText('Draft title') as HTMLInputElement).value).toBe(
    'Newer unsaved revision',
  );
});
it('clears unchanged successfully saved input but retains it on a rejected save', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      Response.json(
        { success: false, error: { code: 'CONFLICT', message: 'Reload first' } },
        { status: 409 },
      ),
    );
  vi.stubGlobal('fetch', fetch);
  render(<Editor />);
  fireEvent.change(screen.getByLabelText('Draft title'), { target: { value: 'Draft revision' } });
  await act(async () => {
    await clientFetch('/api/editor/settings', { method: 'POST' });
  });
  expect(screen.getByText(/Unsaved changes/)).toBeTruthy();
  fetch.mockResolvedValue(Response.json({ success: true, data: {} }));
  await act(async () => {
    await clientFetch('/api/editor/settings', { method: 'POST' });
  });
  expect(screen.queryByText(/Unsaved changes/)).toBeNull();
});
