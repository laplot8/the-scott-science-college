import { afterEach, expect, it, vi } from 'vitest';
import { domainApi, DomainRequestError } from '@/components/domain-forms';
afterEach(() => vi.unstubAllGlobals());
it('preserves the server authorization code, exact message and denied status without treating denial as data', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json(
        {
          ok: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Your role cannot perform this action.',
          },
        },
        { status: 403 },
      ),
    ),
  );
  await expect(domainApi('dashboard', '?role=Principal')).rejects.toMatchObject({
    code: 'FORBIDDEN',
    status: 403,
    message: 'Your role cannot perform this action.',
  });
});
it('distinguishes expiration and does not infer a permission or freshness decision from text', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json(
        { ok: false, error: { code: 'UNAUTHORIZED', message: 'Sign in to the ERP.' } },
        { status: 401 },
      ),
    ),
  );
  await expect(domainApi('dashboard', '')).rejects.toBeInstanceOf(DomainRequestError);
  await expect(domainApi('dashboard', '')).rejects.toMatchObject({
    code: 'UNAUTHORIZED',
    status: 401,
  });
});
it('keeps unknown message-only failures as errors without inventing an authorization code', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json(
        { ok: false, error: { message: 'Your role cannot perform this action.' } },
        { status: 403 },
      ),
    ),
  );
  await expect(domainApi('dashboard', '')).rejects.toMatchObject({ code: '', status: 403 });
});
it('retains same-origin GET semantics, abort handling and successful DTO values', async () => {
  const fetch = vi.fn(async () => Response.json({ ok: true, data: { value: 'PKR -1,234.50' } }));
  vi.stubGlobal('fetch', fetch);
  const controller = new AbortController();
  await expect(
    domainApi(
      'dashboard',
      '?from=2026-11-04',
      undefined,
      undefined,
      'GET',
      undefined,
      controller.signal,
    ),
  ).resolves.toEqual({ value: 'PKR -1,234.50' });
  expect(fetch).toHaveBeenCalledWith(
    '/api/dashboard/?from=2026-11-04',
    expect.objectContaining({
      method: 'GET',
      credentials: 'same-origin',
      signal: expect.any(AbortSignal),
    }),
  );
});

it('rejects malformed JSON as a readable service error rather than throwing a parser exception', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response('<html>gateway error</html>', {
          status: 502,
          headers: { 'Content-Type': 'text/html' },
        }),
    ),
  );
  await expect(domainApi('dashboard', '')).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
    status: 502,
  });
});
it('rejects success envelopes without data rather than treating missing records as success', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ ok: true })),
  );
  await expect(domainApi('dashboard', '')).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
    status: 200,
  });
});
