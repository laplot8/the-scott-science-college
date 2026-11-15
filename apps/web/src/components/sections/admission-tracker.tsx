'use client';
import { clientFetch } from '@/lib/client-request';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ShieldCheck, ArrowRight, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormField, TextField, RequiredNote } from '@/components/ui/primitives';
import {
  applicationStatuses,
  trackingStartSchema,
  trackingVerifySchema,
  type ApplicantStatus,
} from '@/lib/admissions/contracts';
import type { Success, Failure } from '@/types/api';
import { useEditorReady } from './use-editor-ready';
class TrackingError extends Error {
  constructor(
    message: string,
    public code: string,
  ) {
    super(message);
  }
}
async function request<T>(url: string, data?: unknown): Promise<T> {
  const response = await clientFetch(`/api/admissions/tracking/${url}`, {
    ...(data === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }),
    cache: 'no-store',
  });
  const result = (await response.json()) as Success<T> | Failure;
  if (!result.success) throw new TrackingError(result.error.message, result.error.code);
  return result.data;
}
const date = (v: string) =>
  new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeZone: 'Asia/Karachi' }).format(
    new Date(v),
  );
export function AdmissionTracker() {
  const ready = useEditorReady(),
    [reference, setReference] = useState(''),
    [email, setEmail] = useState(''),
    [challenge, setChallenge] = useState(''),
    [code, setCode] = useState(''),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(''),
    [fieldErrors, setFieldErrors] = useState<Record<string, string>>({}),
    [notice, setNotice] = useState(''),
    [status, setStatus] = useState<ApplicantStatus | null>(null);
  const lock = useRef(false),
    heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    let live = true;
    const load = () =>
      request<ApplicantStatus>('status')
        .then((v) => {
          if (live) setStatus(v);
        })
        .catch((e) => {
          if (live) setStatus(null);
          if (live && !(e instanceof TrackingError && e.code === 'VERIFICATION_REQUIRED'))
            setError('Tracking is temporarily unavailable. Please retry.');
        })
        .finally(() => {
          if (live) setBusy(false);
        });
    void load();
    const clear = () => {
      setStatus(null);
      setBusy(true);
    };
    const restore = () => {
      void load();
    };
    const show = (event: PageTransitionEvent) => {
      if (event.persisted) restore();
    };
    window.addEventListener('pagehide', clear);
    window.addEventListener('pageshow', show);
    window.addEventListener('popstate', restore);
    return () => {
      live = false;
      window.removeEventListener('pagehide', clear);
      window.removeEventListener('pageshow', show);
      window.removeEventListener('popstate', restore);
    };
  }, []);
  async function act(action: 'start' | 'verify' | 'refresh' | 'close') {
    if (lock.current) return;
    setError('');
    setFieldErrors({});
    setNotice('');

    if (action === 'start') {
      const newErrors: Record<string, string> = {};
      const trimmedRef = reference.trim();
      const trimmedEmail = email.trim();

      if (!trimmedRef) {
        newErrors.reference = 'Enter your application reference number.';
      } else {
        const refParsed = trackingStartSchema.shape.reference.safeParse(trimmedRef);
        if (!refParsed.success) {
          newErrors.reference = 'Enter a valid reference starting with SC- (from your receipt).';
        }
      }

      if (!trimmedEmail) {
        newErrors.email = 'Enter the email address used on your application.';
      } else {
        const emailParsed = trackingStartSchema.shape.email.safeParse(trimmedEmail);
        if (!emailParsed.success) {
          newErrors.email = 'Enter a valid email address.';
        }
      }

      if (Object.keys(newErrors).length > 0) {
        setFieldErrors(newErrors);
        const firstKey = Object.keys(newErrors)[0];
        document.getElementById(`tracking-${firstKey}`)?.focus();
        return;
      }
    } else if (action === 'verify') {
      const newErrors: Record<string, string> = {};
      const trimmedCode = code.trim();
      if (!trimmedCode) {
        newErrors.code = 'Enter the eight-digit verification code from your email.';
      } else if (!/^\d{8}$/.test(trimmedCode)) {
        newErrors.code = 'The verification code must be exactly 8 digits.';
      }

      if (Object.keys(newErrors).length > 0) {
        setFieldErrors(newErrors);
        document.getElementById('tracking-code')?.focus();
        return;
      }
    }

    lock.current = true;
    setBusy(true);
    try {
      if (action === 'start') {
        const parsed = trackingStartSchema.safeParse({
          reference: reference.trim(),
          email: email.trim(),
        });
        if (!parsed.success)
          throw new Error('Enter your full application reference and a valid email address.');
        const result = await request<{ challenge: string; message: string }>('start', parsed.data);
        setChallenge(result.challenge);
        setCode('');
        setNotice(result.message);
      } else if (action === 'verify') {
        const parsed = trackingVerifySchema.safeParse({ challenge, code: code.trim() });
        if (!parsed.success) throw new Error('Enter the eight-digit code from your email.');
        await request('verify', parsed.data);
        setCode('');
        setChallenge('');
        setReference('');
        setEmail('');
        setStatus(await request<ApplicantStatus>('status'));
        requestAnimationFrame(() => heading.current?.focus());
      } else if (action === 'refresh') {
        setStatus(await request<ApplicantStatus>('status'));
        setNotice('Status refreshed from admissions.');
      } else {
        await request('status', {});
        setStatus(null);
        setChallenge('');
        setCode('');
        setReference('');
        setEmail('');
        setNotice('Your secure session has ended.');
      }
    } catch (e) {
      if (action === 'refresh') setStatus(null);
      setError(e instanceof Error ? e.message : 'The connection failed. Please try again.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="tracking-layout">
      <aside className="tracking-intro">
        <ShieldCheck size={40} strokeWidth={1} aria-hidden />
        <p className="eyebrow">Private by design</p>
        <h2>
          Your progress.
          <br />
          Your peace of mind.
        </h2>
        <p>
          Use the reference from your receipt and the email address on your application. We’ll ask
          you to verify that inbox before showing a status.
        </p>
        <p className="small-copy">
          Codes expire in 10 minutes and work only in the browser that requested them. A verified
          session lasts 15 minutes. There is no public applicant search.
        </p>
        <Link href="/contact?category=admissions#inquiry" className="text-link">
          Need help accessing your email?
        </Link>
      </aside>
      <section className="tracking-panel" aria-busy={busy}>
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="notice">
            {notice}
          </p>
        )}
        {status ? (
          <>
            <p className="eyebrow">Verified application</p>
            <h2 ref={heading} tabIndex={-1}>
              Where things stand.
            </h2>
            <p className="application-reference">{status.reference}</p>
            <p>{status.program}</p>
            <p className="tracking-current">{applicationStatuses[status.status]}</p>
            <p>
              Received {date(status.receivedAt)} · Updated {date(status.updatedAt)}
            </p>
            <ol className="tracking-timeline" aria-label="Application status history">
              {status.history.map((item, i) => (
                <li key={i}>
                  <Check size={17} aria-hidden />
                  <div>
                    <strong>{applicationStatuses[item.status]}</strong>
                    <p>{date(item.at)}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="small-copy">
              Review stages: Received → Under review → Additional information requested (when
              needed) → Approved or Declined. Only admissions staff make decisions.
            </p>
            {status.status === 'additional-information' && (
              <p className="notice">
                Contact admissions to ask which further information is needed and how to share it
                securely. Do not include private records in a general inquiry.
              </p>
            )}
            <div className="editor-actions">
              <Button onClick={() => void act('refresh')} loading={busy}>
                Refresh status
              </Button>
              <Button variant="outline" onClick={() => void act('close')} disabled={busy}>
                End secure session
              </Button>
            </div>
            <p className="small-copy">End your session when using a shared device.</p>
          </>
        ) : (
          <form
            method="post"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void act(challenge ? 'verify' : 'start');
            }}
          >
            <fieldset disabled={!ready || busy} className="inquiry-fields">
              <legend className="sr-only">Verify application email</legend>
              <h2>{challenge ? 'Check your email.' : 'Let’s find your next step.'}</h2>
              <RequiredNote />
              {challenge ? (
                <>
                  <p>
                    If the details match, look for an eight-digit code in your application inbox.
                    Check spam, then request a new code if it hasn’t arrived.
                  </p>
                  <FormField
                    id="tracking-code"
                    label="Email verification code"
                    required
                    error={fieldErrors.code}
                    hint="Eight digits. No need to race a countdown."
                  >
                    <TextField
                      id="tracking-code"
                      value={code}
                      onChange={(e) => {
                        setCode(e.target.value);
                        if (fieldErrors.code) setFieldErrors((prev) => ({ ...prev, code: '' }));
                      }}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{8}"
                      maxLength={8}
                      required
                      aria-required="true"
                      aria-invalid={!!fieldErrors.code}
                      aria-describedby={
                        fieldErrors.code
                          ? 'tracking-code-error'
                          : 'tracking-code-hint'
                      }
                    />
                  </FormField>
                  <Button type="submit" loading={busy}>
                    Verify and view status <ArrowRight size={17} aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setChallenge('');
                      setCode('');
                      setNotice('');
                      setError('');
                      setFieldErrors({});
                    }}
                  >
                    Change details or request a new code
                  </Button>
                </>
              ) : (
                <>
                  <FormField
                    id="tracking-reference"
                    label="Application reference"
                    required
                    error={fieldErrors.reference}
                    hint="Copy the full SC- reference from your receipt."
                  >
                    <TextField
                      id="tracking-reference"
                      value={reference}
                      onChange={(e) => {
                        setReference(e.target.value);
                        if (fieldErrors.reference)
                          setFieldErrors((prev) => ({ ...prev, reference: '' }));
                      }}
                      maxLength={39}
                      autoComplete="off"
                      spellCheck={false}
                      required
                      aria-required="true"
                      aria-invalid={!!fieldErrors.reference}
                      aria-describedby={
                        fieldErrors.reference
                          ? 'tracking-reference-error'
                          : 'tracking-reference-hint'
                      }
                    />
                  </FormField>
                  <FormField
                    id="tracking-email"
                    label="Application email"
                    required
                    error={fieldErrors.email}
                  >
                    <TextField
                      id="tracking-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
                      }}
                      maxLength={254}
                      required
                      aria-required="true"
                      aria-invalid={!!fieldErrors.email}
                      aria-describedby={fieldErrors.email ? 'tracking-email-error' : undefined}
                    />
                  </FormField>
                  <Button type="submit" loading={busy}>
                    Request verification code <ArrowRight size={17} aria-hidden />
                  </Button>
                </>
              )}
            </fieldset>
          </form>
        )}
        <Link href="/admissions" className="text-link tracking-back">
          Back to admissions
        </Link>
      </section>
    </div>
  );
}
