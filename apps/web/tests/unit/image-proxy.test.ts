import { expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '@/proxy';
it('denies legacy consent-controlled optimizer URLs before cached image handling', () => {
  const response = proxy(
    new NextRequest(
      'http://localhost/_next/image?url=%2Fapi%2Fmedia%2F1234567890abcdef12345678&w=256&q=75',
    ),
  );
  expect(response.status).toBe(404);
  expect(response.headers.get('cache-control')).toContain('no-store');
});
it.each([
  '%2Fapi%2F%2Fmedia%2F1234567890abcdef12345678',
  'https%3A%2F%2Fexample.test%2Fphoto.png',
  '%252Fapi%252Fmedia%252F1234567890abcdef12345678',
])('rejects ambiguous or external optimizer resources: %s', (url) => {
  const response = proxy(new NextRequest(`http://localhost/_next/image?url=${url}&w=256&q=75`));
  expect(response.status).toBe(404);
  expect(response.headers.get('cache-control')).toContain('no-store');
});
