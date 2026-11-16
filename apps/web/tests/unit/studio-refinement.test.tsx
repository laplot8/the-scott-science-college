// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { StudioDataTable } from '@/components/studio/studio-data-table';
import { MediaPickerModal } from '@/components/studio/media-picker-modal';

vi.mock('next/image', () => ({
  default: ({
    unoptimized: _unoptimized,
    ...props
  }: ComponentProps<'img'> & { unoptimized?: boolean }) => {
    void _unoptimized;
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...props} alt={props.alt ?? ''} />;
  },
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('lets keyboard users open an approved media library, choose an image, and close with Escape', () => {
  const select = vi.fn();
  render(
    <MediaPickerModal
      images={[
        { id: 'a', alt: 'Physics laboratory' },
        { id: 'b', alt: 'Science fair' },
      ]}
      selectedId=""
      onSelect={select}
    />,
  );
  const opener = screen.getByRole('button', { name: /choose an approved image from library/i });
  opener.focus();
  fireEvent.click(opener);
  expect(screen.getByRole('dialog', { name: 'Approved Media Library' })).toBeTruthy();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(opener);
  fireEvent.change(screen.getByRole('textbox', { name: 'Search approved images' }), {
    target: { value: 'fair' },
  });
  expect(screen.queryByRole('button', { name: 'Choose image: Physics laboratory' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Choose image: Science fair' }));
  expect(select).toHaveBeenCalledWith('b', 'Science fair');
});

it('makes a filtered-empty records view recoverable without reloading the page', () => {
  render(
    <StudioDataTable
      title="Stories"
      items={[{ id: '1', title: 'Annual Science Fair', status: 'published' }]}
      columns={[{ key: 'title', header: 'Title', render: (row) => row.title }]}
      keyExtractor={(row) => row.id}
      searchFilter={(row, query) => row.title.toLowerCase().includes(query)}
      statusExtractor={(row) => row.status}
    />,
  );
  fireEvent.change(screen.getByRole('textbox', { name: 'Search table records' }), {
    target: { value: 'nothing' },
  });
  expect(screen.getByText('No records match your active filters.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Clear search and filters' }));
  expect(screen.getByText('Annual Science Fair')).toBeTruthy();
});
