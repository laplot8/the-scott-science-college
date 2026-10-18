import { render, screen } from '@testing-library/react';
import { it, expect } from 'vitest';
import { FormField, TextField } from '@/components/ui/primitives';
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
// @vitest-environment jsdom
