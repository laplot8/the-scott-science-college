'use client';
import {
  useRef,
  useState,
  useSyncExternalStore,
  useId,
  isValidElement,
  cloneElement,
  type ReactNode,
} from 'react';
const subscribe = () => () => {};
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
export async function domainApi<T>(
  area: string,
  path: string,
  input?: unknown,
  csrf?: string,
  method = input === undefined ? 'GET' : 'POST',
  key?: string,
): Promise<T> {
  const response = await fetch(`/api/${area}/${path}`, {
    method,
    credentials: 'same-origin',
    signal: AbortSignal.timeout(20000),
    headers: {
      ...(input === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    ...(input === undefined ? {} : { body: JSON.stringify(input) }),
  });
  const body = (await response.json()) as { ok: boolean; data: T; error?: { message: string } };
  if (!response.ok || !body.ok)
    throw new Error(body.error?.message ?? 'Request failed. Try again.');
  return body.data;
}
export function useDomainAction(area: string, csrf: string) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  const pending = useRef<{ signature: string; key: string } | null>(null);
  async function run<T>(
    path: string,
    input: unknown,
    method = 'POST',
    success = 'Saved with audit history.',
  ) {
    setBusy(true);
    setError('');
    setMessage('');
    const signature = JSON.stringify([path, method, input]);
    if (pending.current?.signature !== signature)
      pending.current = { signature, key: crypto.randomUUID() };
    try {
      const result = await domainApi<T>(area, path, input, csrf, method, pending.current.key);
      pending.current = null;
      setMessage(success);
      return result;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed.');
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, message, run, setError };
}
export function Feedback({ error, message }: { error: string; message: string }) {
  return (
    <>
      {error && (
        <p className="status error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="status" role="status">
          {message}
        </p>
      )}
    </>
  );
}
export function Field({
  name,
  label,
  children,
  ...props
}: {
  name: string;
  label: string;
  children?: ReactNode;
  type?: string;
  required?: boolean;
  defaultValue?: string;
  readOnly?: boolean;
  maxLength?: number;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children ? (
        isValidElement<{ id?: string }>(children) ? (
          cloneElement(children, { id })
        ) : (
          children
        )
      ) : (
        <input id={id} name={name} {...props} />
      )}
    </div>
  );
}
export function Save({ busy, children }: { busy: boolean; children: ReactNode }) {
  const hydrated = useHydrated();
  return <button disabled={!hydrated || busy}>{busy ? 'Working…' : children}</button>;
}
export const safeForm = { method: 'post', action: '/api/identity/form-unavailable' } as const;
