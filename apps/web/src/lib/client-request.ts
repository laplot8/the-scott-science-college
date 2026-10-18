import type { Failure, Success } from '@/types/api';

export class ClientRequestError extends Error {
  constructor(
    message: string,
    public code: string,
    public requestId?: string,
  ) {
    super(message);
    this.name = 'ClientRequestError';
  }
}
const reference = (value: unknown) =>
  typeof value === 'string' && /^[a-f0-9-]{36}$/i.test(value) ? value : undefined;

/** Never retries mutations or exposes proxy/HTML/raw exception bodies. */
export async function clientFetch(
  url: string,
  init: RequestInit = {},
  timeoutMs = 30000,
): Promise<Response> {
  const editorial =
    typeof window !== 'undefined' &&
    url.startsWith('/api/editor/') &&
    ['POST', 'PATCH', 'PUT', 'DELETE'].includes((init.method ?? 'GET').toUpperCase());
  // A private in-memory identity associates completion with the editor revision at dispatch.
  const mutation = {};
  if (editorial) window.dispatchEvent(new CustomEvent('scott:editor-saving', { detail: mutation }));
  const controller = new AbortController();
  const abort = () => controller.abort(init.signal?.reason);
  if (init.signal?.aborted) abort();
  else init.signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, cache: 'no-store', signal: controller.signal });
    const id = reference(response.headers.get('x-request-id'));
    let result: unknown;
    try {
      result = await response.json();
    } catch {
      if (controller.signal.aborted)
        throw new ClientRequestError(
          'The request timed out. Your entries remain here. Retry the same request to check its outcome.',
          'TIMEOUT',
          id,
        );
      throw new ClientRequestError(
        'The service returned an unreadable response. Your entries remain here. Please try again.',
        'INVALID_RESPONSE',
        id,
      );
    }
    if (!result || typeof result !== 'object' || !('success' in result))
      throw new ClientRequestError(
        'The service returned an incomplete response. Please try again.',
        'INVALID_RESPONSE',
        id,
      );
    const envelope = result as Success<unknown> | Failure;
    if (envelope.success === true && response.ok && 'data' in envelope) {
      if (editorial)
        window.dispatchEvent(new CustomEvent('scott:editor-saved', { detail: mutation }));
      return new Response(JSON.stringify(envelope), {
        status: response.status,
        headers: response.headers,
      });
    }
    if (
      envelope.success === false &&
      envelope.error &&
      typeof envelope.error.message === 'string' &&
      typeof envelope.error.code === 'string'
    )
      return new Response(
        JSON.stringify({ ...envelope, requestId: reference(envelope.requestId) ?? id ?? '' }),
        { status: response.status, headers: response.headers },
      );
    throw new ClientRequestError(
      'The service could not confirm this request. Your entries remain here. Please try again.',
      'INVALID_RESPONSE',
      id,
    );
  } catch (error) {
    if (error instanceof ClientRequestError) throw error;
    throw new ClientRequestError(
      controller.signal.aborted
        ? 'The request timed out or was cancelled. Your entries remain here. Retry the same request to check its outcome.'
        : 'Unable to reach the service. Your entries remain here. Check your connection and try again.',
      controller.signal.aborted ? 'TIMEOUT' : 'NETWORK_UNAVAILABLE',
    );
  } finally {
    clearTimeout(timer);
    init.signal?.removeEventListener('abort', abort);
  }
}
export async function apiRequest<T>(
  url: string,
  init?: RequestInit,
): Promise<Success<T> | Failure> {
  return (await (await clientFetch(url, init)).json()) as Success<T> | Failure;
}
export async function apiData<T>(url: string, init?: RequestInit): Promise<T> {
  const result = await apiRequest<T>(url, init);
  if (!result.success)
    throw new ClientRequestError(
      [result.error.message, ...Object.values(result.error.fields ?? {}).flat()].join(' '),
      result.error.code,
      result.requestId,
    );
  return result.data;
}
