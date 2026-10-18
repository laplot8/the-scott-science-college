'use client';
import Link from 'next/link';
import { useTransition } from 'react';
import { Button } from './button';
export function PageFailure({
  retry,
  digest,
  global = false,
}: {
  retry: () => void;
  digest?: string;
  global?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const safeDigest =
    typeof digest === 'string' && /^[a-z0-9_-]{1,80}$/i.test(digest) ? digest : undefined;
  return (
    <div className="shell error-page">
      <p className="error-code">
        {global ? 'The Scott Science College' : 'A temporary interruption'}
      </p>
      <h1>{global ? 'We couldn’t load the website.' : 'Let’s try that again.'}</h1>
      <p>
        This page could not load. Your connection or the service may be temporarily unavailable.
        Retry, or return to the college website.
      </p>
      {safeDigest && (
        <p className="field-hint">
          Diagnostic reference: <code>{safeDigest}</code>
        </p>
      )}
      <div className="button-row">
        <Button loading={pending} onClick={() => startTransition(retry)}>
          {pending ? 'Trying again…' : 'Try again'}
        </Button>
        <Link className="button button-outline" href="/">
          Return home
        </Link>
      </div>
    </div>
  );
}
