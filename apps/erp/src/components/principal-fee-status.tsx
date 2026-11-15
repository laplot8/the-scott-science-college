'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { z } from 'zod';
import {
  feeStudentSearch,
  feeStudentSearchResponse,
  paymentStatusResponse,
  type PaymentStatus,
} from '@/server/fees/status-contract';
import { domainApi, DomainRequestError, Field, useHydrated } from './domain-forms';
import { WorkspaceIcon } from './workspace-icon';

const labels: Record<PaymentStatus, string> = {
  Paid: 'Paid',
  Unpaid: 'Unpaid',
  Partial: 'Partial',
  SettledByCredit: 'Settled by credit',
  NoCharge: 'No charge',
};
const explanation: Partial<Record<PaymentStatus, string>> = {
  Partial: 'A payment was received, and part of the fee is still due.',
  SettledByCredit: 'A credit or waiver helped settle the fee.',
  NoCharge: 'There is no active fee charge for this period.',
};
type SearchResult = z.infer<typeof feeStudentSearchResponse>;
type Problem = { phase: 'unavailable' | 'error'; message: string };
type Search = { phase: 'idle' | 'loading' } | { phase: 'ready'; data: SearchResult } | Problem;
type Check = { phase: 'loading' } | { phase: 'ready'; status: PaymentStatus } | Problem;

function problem(error: unknown): Problem {
  if (error instanceof DomainRequestError) {
    if (error.status === 401)
      return { phase: 'unavailable', message: 'Your session ended. Sign in again to continue.' };
    if (error.status === 403)
      return { phase: 'unavailable', message: 'Your account cannot check student fee status.' };
    if (error.status === 404)
      return {
        phase: 'unavailable',
        message: 'Status is unavailable for this student and period.',
      };
    if (error.code === 'PAYMENT_STATUS_UNAVAILABLE')
      return { phase: 'unavailable', message: 'The fee office needs to confirm this status.' };
  }
  return { phase: 'error', message: 'We couldn’t load this information. Try again.' };
}

export function PrincipalFeeStatus({ today }: { today: string }) {
  const hydrated = useHydrated();
  const [search, setSearch] = useState<Search>({ phase: 'idle' });
  const [checks, setChecks] = useState<Record<string, Check>>({});
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  function clear() {
    active.current?.abort();
    active.current = null;
    setSearch({ phase: 'idle' });
    setChecks({});
  }

  async function find(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hydrated || search.phase === 'loading') return;
    const fields = new FormData(event.currentTarget);
    const input = feeStudentSearch.safeParse({ q: fields.get('q'), period: fields.get('period') });
    clear();
    if (!input.success) {
      setSearch({
        phase: 'error',
        message: 'Enter at least two characters and a valid fee period.',
      });
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setSearch({ phase: 'loading' });
    try {
      const query = new URLSearchParams(input.data);
      const result = feeStudentSearchResponse.parse(
        await domainApi<unknown>(
          'fees',
          `status/students?${query}`,
          undefined,
          undefined,
          'GET',
          undefined,
          controller.signal,
        ),
      );
      if (result.period !== input.data.period) throw new Error('Unexpected fee period');
      if (!controller.signal.aborted) setSearch({ phase: 'ready', data: result });
    } catch (error) {
      if (!controller.signal.aborted) setSearch(problem(error));
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  async function check(studentId: string, period: string) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setChecks((previous) => ({ ...previous, [studentId]: { phase: 'loading' } }));
    try {
      const query = new URLSearchParams({ studentId, period });
      const result = paymentStatusResponse.parse(
        await domainApi<unknown>(
          'fees',
          `status?${query}`,
          undefined,
          undefined,
          'GET',
          undefined,
          controller.signal,
        ),
      );
      if (result.studentId !== studentId || result.period !== period)
        throw new Error('Unexpected fee status target');
      if (!controller.signal.aborted)
        setChecks((previous) => ({
          ...previous,
          [studentId]: { phase: 'ready', status: result.status },
        }));
    } catch (error) {
      if (!controller.signal.aborted) {
        const issue = problem(error);
        if (error instanceof DomainRequestError && (error.status === 401 || error.status === 403)) {
          setSearch(issue);
          setChecks({});
        } else {
          setChecks((previous) => ({ ...previous, [studentId]: issue }));
        }
      }
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  const result = search.phase === 'ready' ? search.data : null;
  const checking = Object.values(checks).some((row) => row.phase === 'loading');
  return (
    <div className="principal-payment">
      <p>Choose the fee period, then find a student by name or code.</p>
      <form aria-label="Find students for fee status" onSubmit={find} onChange={clear}>
        <Field
          name="period"
          label="Fee period start"
          type="date"
          defaultValue={`${today.slice(0, 7)}-01`}
          required
        />
        <Field name="q" label="Student name or code">
          <input name="q" type="search" minLength={2} maxLength={80} autoComplete="off" required />
        </Field>
        <button disabled={!hydrated} aria-disabled={search.phase === 'loading' || undefined}>
          Find students
        </button>
      </form>
      <p
        role="status"
        className={
          search.phase === 'loading' || result?.rows.length === 0 ? undefined : 'visually-hidden'
        }
      >
        {search.phase === 'loading'
          ? 'Finding students…'
          : result?.rows.length === 0
            ? 'No eligible students match this search for the selected period.'
            : result
              ? `${result.rows.length} ${result.rows.length === 1 ? 'student shown' : 'students shown'}.`
              : ''}
      </p>
      {(search.phase === 'error' || search.phase === 'unavailable') && (
        <p role="alert" className="fee-status-problem">
          {search.message}
        </p>
      )}
      {!!result?.rows.length && (
        <>
          <table>
            <caption className="visually-hidden">
              Matched students and fee status for {result.period}
            </caption>
            <thead>
              <tr>
                <th scope="col">Student</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map(({ studentId, name, code }) => {
                const current = checks[studentId];
                return (
                  <tr key={studentId}>
                    <th scope="row">
                      <strong>{name}</strong>
                      <span>{code}</span>
                    </th>
                    <td>
                      <div aria-live="polite">
                        {current?.phase === 'loading' && <p>Checking status…</p>}
                        {current?.phase === 'ready' && (
                          <>
                            <span className="fee-status-badge" data-payment-status={current.status}>
                              {labels[current.status]}
                            </span>
                            {explanation[current.status] && <p>{explanation[current.status]}</p>}
                          </>
                        )}
                        {(current?.phase === 'unavailable' || current?.phase === 'error') && (
                          <p className="fee-status-problem">{current.message}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        className="fee-status-check"
                        aria-label={`${current && current.phase !== 'loading' ? 'Check again' : 'Check status'} for ${name}`}
                        aria-disabled={checking || undefined}
                        onClick={() => void check(studentId, result.period)}
                      >
                        {current && current.phase !== 'loading' ? 'Check again' : 'Check status'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {result.more && <p>Refine the name or code to see more matching students.</p>}
        </>
      )}
    </div>
  );
}

export function PrincipalFeeStatusShortcut({ today }: { today: string }) {
  const hydrated = useHydrated();
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="principal-shortcut principal-fee-trigger"
        disabled={!hydrated}
        aria-haspopup="dialog"
        aria-controls={`${title}-dialog`}
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}
      >
        <span className="principal-symbol">
          <WorkspaceIcon href="/fees" />
        </span>
        <span>Student fee status</span>
      </button>
      <dialog
        ref={dialog}
        id={`${title}-dialog`}
        className="principal-fee-dialog"
        aria-labelledby={title}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus();
        }}
      >
        <div className="principal-fee-heading">
          <h2 id={title}>Student fee status</h2>
          <button
            type="button"
            aria-label="Close fee status"
            onClick={() => dialog.current?.close()}
          >
            <WorkspaceIcon href="close" />
          </button>
        </div>
        {open && <PrincipalFeeStatus today={today} />}
      </dialog>
    </>
  );
}
