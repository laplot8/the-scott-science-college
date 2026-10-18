// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Button } from '@/components/ui/button';
afterEach(cleanup);
it('preserves semantic button behavior and disabled state', () => {
  const click = vi.fn();
  render(<Button onClick={click}>Save draft</Button>);
  fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
  expect(click).toHaveBeenCalledOnce();
  cleanup();
  render(
    <Button disabled onClick={click}>
      Saving
    </Button>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Saving' }));
  expect(click).toHaveBeenCalledOnce();
});
