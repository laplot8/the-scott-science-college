import { render, screen, cleanup } from '@testing-library/react';
import { it, expect, afterEach } from 'vitest';
import { FormField, TextField, RequiredIndicator, RequiredNote } from '@/components/ui/primitives';

afterEach(cleanup);

it('associates hints and validation errors without losing an existing description', () => {
  render(
    <FormField
      id="field"
      label="Your name"
      hint="Use your preferred name"
      error="A name is required"
    >
      <TextField id="field" aria-describedby="existing" />
    </FormField>,
  );
  expect(screen.getByRole('textbox').getAttribute('aria-describedby')).toBe(
    'existing field-hint field-error',
  );
  expect(screen.getByRole('textbox').getAttribute('aria-invalid')).toBe('true');
});

it('renders red asterisk and aria-required when required is explicitly set', () => {
  render(
    <FormField id="required-field" label="Email Address" required>
      <TextField id="required-field" />
    </FormField>,
  );

  const label = screen.getByText(/Email Address/);
  expect(label).toBeTruthy();
  const asterisk = label.querySelector('.required-indicator');
  expect(asterisk).toBeTruthy();
  expect(asterisk?.textContent?.trim()).toBe('*');
  expect(asterisk?.getAttribute('aria-hidden')).toBe('true');

  const input = screen.getByRole('textbox');
  expect(input.getAttribute('aria-required')).toBe('true');
});

it('omits asterisk when field is optional', () => {
  render(
    <FormField id="optional-field" label="Phone (optional)">
      <TextField id="optional-field" />
    </FormField>,
  );

  const label = screen.getByText(/Phone \(optional\)/);
  expect(label.querySelector('.required-indicator')).toBeNull();
  expect(screen.getByRole('textbox').getAttribute('aria-required')).toBeNull();
});

it('automatically detects required child and renders asterisk', () => {
  render(
    <FormField id="auto-detected" label="Full Name">
      <TextField id="auto-detected" required />
    </FormField>,
  );

  const label = screen.getByText(/Full Name/);
  const asterisk = label.querySelector('.required-indicator');
  expect(asterisk).toBeTruthy();
  expect(screen.getByRole('textbox').getAttribute('aria-required')).toBe('true');
});

it('renders standalone RequiredIndicator with aria-hidden', () => {
  render(
    <span data-testid="test-label">
      Name <RequiredIndicator />
    </span>,
  );
  const indicator = screen.getByTestId('test-label').querySelector('.required-indicator');
  expect(indicator).toBeTruthy();
  expect(indicator?.textContent?.trim()).toBe('*');
  expect(indicator?.getAttribute('aria-hidden')).toBe('true');
});

it('renders explanatory required note', () => {
  render(<RequiredNote />);
  expect(screen.getByText(/Fields marked/)).toBeTruthy();
  expect(screen.getByText('*')).toBeTruthy();
});

// @vitest-environment jsdom
