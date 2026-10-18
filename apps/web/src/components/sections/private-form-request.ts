import { clientFetch } from '@/lib/client-request';
import type { Failure, Success } from '@/types/api';
export type PrivateReceipt = {
  reference: string;
  acknowledgmentStatus: string;
  duplicate: boolean;
};
export async function privateFormRequest(
  endpoint: string,
  form: FormData,
  retry: { current: { hash: string; key: string } },
) {
  const file = form.get('file');
  if (file instanceof File && file.size > 3 * 1024 * 1024)
    return {
      success: false,
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Choose a file no larger than 3 MB.' },
      requestId: 'client-validation',
    } satisfies Failure;
  const bytes = file instanceof File ? await file.arrayBuffer() : new ArrayBuffer(0);
  const hash =
    Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('') + JSON.stringify([...form].filter(([key]) => key !== 'file'));
  if (retry.current.hash !== hash) retry.current = { hash, key: crypto.randomUUID() };
  const response = await clientFetch(endpoint, {
    method: 'POST',
    headers: { 'Idempotency-Key': retry.current.key },
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  return (await response.json()) as Success<PrivateReceipt> | Failure;
}
