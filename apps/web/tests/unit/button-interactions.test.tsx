// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
afterEach(cleanup);

it('opts public navigation into presentation without leaking variant props to the DOM', () => {
  render(
    <Button appearance="institutional" variant="outline" asChild>
      <Link href="/admissions">Admissions</Link>
    </Button>,
  );
  const link = screen.getByRole('link', { name: 'Admissions' });
  expect(link.classList.contains('button-institutional')).toBe(true);
  expect(link.classList.contains('button-outline')).toBe(true);
  expect(link.getAttribute('href')).toBe('/admissions');
  expect(link.hasAttribute('appearance')).toBe(false);
  expect(link.hasAttribute('disabled')).toBe(false);
});
it('leaves ordinary form and editorial buttons on their existing appearance', () => {
  render(
    <Button type="submit" nativeSubmit>
      Save draft
    </Button>,
  );
  const button = screen.getByRole('button', { name: 'Save draft' }) as HTMLButtonElement;
  expect(button.classList.contains('button-institutional')).toBe(false);
  expect(button.type).toBe('submit');
  expect(button.disabled).toBe(false);
});
it('retains accessible icon-only controls and click behavior', () => {
  const click = vi.fn();
  render(
    <Button appearance="institutional" size="icon" aria-label="Next slide" onClick={click}>
      <svg aria-hidden />
    </Button>,
  );
  const button = screen.getByRole('button', { name: 'Next slide' });
  expect(button.classList.contains('button-icon')).toBe(true);
  fireEvent.click(button);
  expect(click).toHaveBeenCalledOnce();
});
it.each(['disabled', 'loading'] as const)('keeps %s public buttons blocked', (state) => {
  const click = vi.fn();
  render(
    <Button appearance="institutional" {...{ [state]: true }} onClick={click}>
      Continue
    </Button>,
  );
  const button = screen.getByRole('button', { name: 'Continue' }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  fireEvent.click(button);
  expect(click).not.toHaveBeenCalled();
  if (state === 'loading') expect(button.getAttribute('aria-busy')).toBe('true');
});
it.each(['disabled', 'loading'] as const)(
  'preserves %s anchor prevention and accessible state',
  (state) => {
    const click = vi.fn();
    render(
      <Button appearance="institutional" asChild {...{ [state]: true }} onClick={click}>
        <Link href="/academics">Explore programs</Link>
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Explore programs' });
    expect(link.getAttribute('aria-disabled')).toBe('true');
    expect(link.getAttribute('href')).toBe('/academics');
    expect(fireEvent.click(link)).toBe(false);
    expect(click).not.toHaveBeenCalled();
  },
);
it('preserves pre-hydration native submission safety and server navigation', () => {
  const html = renderToString(
    <>
      <Button appearance="institutional">Open menu</Button>
      <Button appearance="institutional" asChild>
        <Link href="/portal">Portal</Link>
      </Button>
      <Button nativeSubmit type="submit">
        Submit
      </Button>
    </>,
  );
  const root = document.createElement('div');
  root.innerHTML = html;
  expect(root.querySelector('button')!.disabled).toBe(true);
  expect(root.querySelector('a')!.getAttribute('href')).toBe('/portal');
  expect(root.querySelector('a')!.hasAttribute('aria-disabled')).toBe(false);
  expect(root.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
});
