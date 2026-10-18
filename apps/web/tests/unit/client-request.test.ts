import { afterEach, expect, it, vi } from 'vitest';
import { apiRequest, clientFetch } from '@/lib/client-request';
const id = '12345678-1234-1234-1234-123456789abc';
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it('preserves the actual API receipt and idempotency header without retrying', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      Response.json({ success: true, data: { reference: 'SC-test' }, requestId: id }),
    );
  vi.stubGlobal('fetch', fetch);
  const result = await apiRequest('/api/contact', {
    method: 'POST',
    headers: { 'Idempotency-Key': 'unchanged' },
  });
  expect(result).toMatchObject({ success: true, data: { reference: 'SC-test' } });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][1]).toMatchObject({
    cache: 'no-store',
    headers: { 'Idempotency-Key': 'unchanged' },
  });
});
it.each([401, 403, 409, 413, 415, 422, 429, 503])(
  'preserves status %i, safe error fields and retry advice',
  async (status) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          {
            success: false,
            error: { code: 'TEST_ERROR', message: 'Try later', fields: { name: ['Check name'] } },
            requestId: id,
          },
          { status, headers: { 'Retry-After': '60' } },
        ),
      ),
    );
    const response = await clientFetch('/api/test');
    expect(response.status).toBe(status);
    expect((await response.json()).error.fields.name).toEqual(['Check name']);
    expect(response.headers.get('retry-after')).toBe('60');
  },
);
it('does not display raw HTML, secrets or syntax exceptions for non-JSON outages', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response('<html>private-db-secret</html>', { status: 503 })),
  );
  await expect(apiRequest('/api/test')).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
    message: expect.not.stringContaining('private-db-secret'),
  });
});
it('rejects inconsistent success HTTP statuses and incomplete envelopes', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ success: true, data: {} }, { status: 500 })),
  );
  await expect(apiRequest('/api/test')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
});
it('bounds the response body wait and cleans up without repeating a mutation', async () => {
  vi.useFakeTimers();
  const fetch = vi.fn(async (_url, init) => ({
    headers: new Headers(),
    json: () =>
      new Promise((_resolve, reject) =>
        init.signal.addEventListener('abort', () =>
          reject(new DOMException('aborted', 'AbortError')),
        ),
      ),
  }));
  vi.stubGlobal('fetch', fetch);
  const pending = expect(clientFetch('/api/test', { method: 'POST' }, 100)).rejects.toMatchObject({
    code: 'TIMEOUT',
  });
  await vi.advanceTimersByTimeAsync(101);
  await pending;
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});
it('normalizes a network failure without exposing raw messages', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('secret-host-name')));
  await expect(apiRequest('/api/test')).rejects.toMatchObject({
    code: 'NETWORK_UNAVAILABLE',
    message: expect.not.stringContaining('secret-host-name'),
  });
});
