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
import { useToast } from './toast-provider';
import { formatFriendlyError } from '@/lib/friendly-error';
const subscribe = () => () => {};
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
// Preserve the server's error code for corrective UI; it never grants access.
export class DomainRequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export async function domainApi<T>(
  area: string,
  path: string,
  input?: unknown,
  csrf?: string,
  method = input === undefined ? 'GET' : 'POST',
  key?: string,
  signal?: AbortSignal,
): Promise<T> {
  const timeout = AbortSignal.timeout(20000);
  let response: Response;
  try {
    response = await fetch(`/api/${area}/${path}`, {
      method,
      credentials: 'same-origin',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: {
        ...(input === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        ...(key ? { 'Idempotency-Key': key } : {}),
      },
      ...(input === undefined ? {} : { body: JSON.stringify(input) }),
    });
  } catch (error) {
    // Caller-initiated cancellation is not a failed authorization or business action.
    if (signal?.aborted) throw error;
    throw new DomainRequestError(
      timeout.aborted
        ? 'The request timed out. Check the current record before retrying.'
        : 'Cannot reach the ERP service. Check your connection and try again.',
      timeout.aborted ? 'TIMEOUT' : 'NETWORK_UNAVAILABLE',
      0,
    );
  }
  let body: { ok: boolean; data: T; error?: { message: string; code?: string } };
  try {
    body = await response.json();
  } catch {
    throw new DomainRequestError(
      'The service returned an unreadable response. Try again.',
      'INVALID_RESPONSE',
      response.status,
    );
  }
  if (!body || typeof body !== 'object' || typeof body.ok !== 'boolean')
    throw new DomainRequestError(
      'The service returned an incomplete response.',
      'INVALID_RESPONSE',
      response.status,
    );
  if (!response.ok || !body.ok)
    throw new DomainRequestError(
      typeof body.error?.message === 'string' ? body.error.message : 'Request failed. Try again.',
      typeof body.error?.code === 'string' ? body.error.code : '',
      response.status,
    );
  if (!Object.prototype.hasOwnProperty.call(body, 'data'))
    throw new DomainRequestError(
      'The service returned an incomplete response.',
      'INVALID_RESPONSE',
      response.status,
    );
  return body.data;
}
export function useDomainAction(area: string, csrf: string) {
  const notify = useToast();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  const pending = useRef<{ signature: string; key: string } | null>(null);
  const inFlight = useRef(false);
  async function run<T>(
    path: string,
    input: unknown,
    method = 'POST',
    success = 'Saved with audit history.',
  ) {
    if (inFlight.current) return undefined;
    inFlight.current = true;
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
      notify(success, 'success');
      return result;
    } catch (e) {
      const friendly = formatFriendlyError(e);
      setError(friendly.message);
      notify(friendly.message, 'error');
      return undefined;
    } finally {
      inFlight.current = false;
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
  const required = children
    ? isValidElement<{ required?: boolean }>(children) && children.props.required === true
    : props.required === true;
  return (
    <div className="field">
      {required ? (
        <div className="field-label">
          <label htmlFor={id}>{label}</label>
          <span className="field-required" aria-hidden="true">
            <span className="field-required-asterisk">*</span> (required)
          </span>
        </div>
      ) : (
        <label htmlFor={id}>{label}</label>
      )}
      {children ? (
        isValidElement<{ id?: string; 'aria-label'?: string }>(children) ? (
          cloneElement(children, {
            id,
            'aria-label': (children.props as { 'aria-label'?: string })['aria-label'] || label,
          })
        ) : (
          children
        )
      ) : (
        <input
          id={id}
          name={name}
          aria-label={label}
          aria-required={required || undefined}
          {...props}
        />
      )}
    </div>
  );
}
export function Save({
  busy,
  children,
  confirm,
}: {
  busy: boolean;
  children: ReactNode;
  confirm?: string;
}) {
  const hydrated = useHydrated(),
    id = useId(),
    button = useRef<HTMLButtonElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    form = useRef<HTMLFormElement | null>(null),
    [preview, setPreview] = useState<{ label: string; value: string }[]>([]);
  return (
    <>
      <button
        ref={button}
        disabled={!hydrated || busy}
        onClick={(e) => {
          if (!confirm) return;
          e.preventDefault();
          const f = e.currentTarget.form;
          if (!f?.reportValidity()) return;
          form.current = f;
          const rows: { label: string; value: string }[] = [];
          for (const [name, value] of new FormData(f)) {
            if (
              typeof value !== 'string' ||
              !value ||
              ![
                'studentId',
                'personId',
                'planId',
                'date',
                'due',
                'period',
                'periodId',
                'amount',
                'decision',
                'reason',
                'reference',
              ].includes(name)
            )
              continue;
            const el = f.elements.namedItem(name);
            const label =
              el instanceof HTMLElement && 'labels' in el
                ? (el as HTMLInputElement).labels?.[0]?.textContent
                : name;
            const displayed =
              el instanceof HTMLSelectElement
                ? (el.selectedOptions[0]?.textContent ?? value)
                : value;
            rows.push({ label: label ?? name, value: displayed.slice(0, 300) });
          }
          setPreview(rows);
          dialog.current?.showModal();
        }}
      >
        {busy ? 'Working…' : children}
      </button>
      {confirm && (
        <dialog
          ref={dialog}
          className="confirmation-dialog"
          aria-labelledby={id}
          aria-describedby={`${id}-description`}
          onClose={() => button.current?.focus()}
          onKeyDown={(e) => {
            if (e.key !== 'Tab') return;
            const controls =
                e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
              first = controls[0],
              last = controls[controls.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last?.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first?.focus();
            }
          }}
        >
          <p className="eyebrow">REVIEW BEFORE RECORDING</p>
          <h2 id={id}>Review {confirm}</h2>
          <p id={`${id}-description`}>
            Check the selected record, dates and amounts. The server will recheck your current
            permission and the approved source before recording this action with audit history.
          </p>
          <dl className="confirmation-summary">
            {preview.map((r, i) => (
              <div key={i}>
                <dt>{r.label}</dt>
                <dd>{r.value}</dd>
              </div>
            ))}
          </dl>
          <div className="actions">
            <button
              type="button"
              className="secondary"
              autoFocus
              onClick={() => dialog.current?.close()}
            >
              Keep editing
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const f = form.current;
                if (!f?.reportValidity()) return;
                dialog.current?.close();
                f.requestSubmit();
              }}
            >
              Confirm {confirm}
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
export const safeForm = { method: 'post', action: '/api/identity/form-unavailable' } as const;
