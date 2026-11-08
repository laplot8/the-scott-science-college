import { afterEach, expect, it, vi } from 'vitest';
import { domainApi, DomainRequestError } from '@/components/domain-forms';
afterEach(() => vi.unstubAllGlobals());
it('preserves the server MFA code, exact message and denied status without treating denial as data', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json(
        {
          ok: false,
          error: {
            code: 'MFA_REQUIRED',
            message: 'Verify your authenticator again for this action.',
          },
        },
        { status: 403 },
      ),
    ),
  );
  await expect(domainApi('dashboard', '?role=Principal')).rejects.toMatchObject({
    code: 'MFA_REQUIRED',
    status: 403,
    message: 'Verify your authenticator again for this action.',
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
it('keeps unknown message-only failures as errors without inventing an MFA code', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json(
        { ok: false, error: { message: 'Verify your authenticator again for this action.' } },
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
