'use client';
import { clientFetch } from '@/lib/client-request';
import { useClientReady } from '@/components/ui/use-client-ready';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { FormField, TextField, RequiredNote } from '@/components/ui/primitives';

export function LoginForm() {
  const router = useRouter();
  const ready = useClientReady();
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [needsMfa, setNeedsMfa] = useState(false);
  const [credentials, setCredentials] = useState<{ email: string; password: string }>({
    email: '',
    password: '',
  });

  return (
    <form
      method="post"
      action="/api/auth/login"
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();
        setError('');
        setFieldErrors({});

        const data = new FormData(event.currentTarget);
        const email = needsMfa ? credentials.email : String(data.get('email') ?? '').trim();
        const password = needsMfa ? credentials.password : String(data.get('password') ?? '');
        const totpCode = needsMfa ? String(data.get('totpCode') ?? '').trim() : undefined;
        const recoveryCode = needsMfa ? String(data.get('recoveryCode') ?? '').trim() : undefined;

        const errors: Record<string, string> = {};
        if (!needsMfa) {
          if (!email) {
            errors.email = 'Please enter your email address.';
          } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            errors.email = 'Please enter a valid email address.';
          }
          if (!password) {
            errors.password = 'Please enter your password.';
          }
        } else {
          if (!totpCode && !recoveryCode) {
            errors.totpCode = 'Enter the 6-digit code or an emergency recovery code.';
          }
        }

        if (Object.keys(errors).length > 0) {
          setFieldErrors(errors);
          const firstKey = Object.keys(errors)[0];
          document.getElementById(`login-${firstKey}`)?.focus();
          return;
        }

        setBusy(true);
        try {
          const payload: Record<string, string | undefined> = { email, password };
          if (totpCode) payload.totpCode = totpCode;
          if (recoveryCode) payload.recoveryCode = recoveryCode;

          const response = await clientFetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const result = await response.json();
          if (result.success) {
            if (
              result.data.requiresMfa &&
              !result.data.setupMfaRequired &&
              !totpCode &&
              !recoveryCode
            ) {
              setNeedsMfa(true);
              setCredentials({ email, password });
            } else {
              router.refresh();
            }
          } else {
            setError(result.error.message);
          }
        } catch {
          setError('The sign-in service could not be reached.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <noscript>
        <p className="notice">Enable JavaScript to sign in securely.</p>
      </noscript>
      <RequiredNote />

      {!needsMfa ? (
        <>
          <FormField id="login-email" label="Email" required error={fieldErrors.email}>
            <TextField
              name="email"
              id="login-email"
              type="email"
              autoComplete="username"
              required
              aria-required="true"
              disabled={busy || !ready}
              maxLength={254}
              aria-invalid={!!fieldErrors.email}
              aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
              onChange={() => {
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
              }}
            />
          </FormField>
          <FormField id="login-password" label="Password" required error={fieldErrors.password}>
            <TextField
              name="password"
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              aria-required="true"
              disabled={busy || !ready}
              maxLength={128}
              aria-invalid={!!fieldErrors.password}
              aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
              onChange={() => {
                if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
              }}
            />
          </FormField>
          <Button loading={busy} disabled={!ready}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600 mb-4">
            A second authentication factor is required for this account. Enter the 6-digit code from
            your authenticator application.
          </p>
          <FormField id="login-totp" label="Authenticator Code" error={fieldErrors.totpCode}>
            <TextField
              name="totpCode"
              id="login-totp"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{6}"
              autoComplete="one-time-code"
              placeholder="123456"
              disabled={busy || !ready}
              maxLength={6}
              aria-invalid={!!fieldErrors.totpCode}
              aria-describedby={fieldErrors.totpCode ? 'login-totp-error' : undefined}
            />
          </FormField>
          <FormField
            id="login-recovery"
            label="Or Emergency Recovery Code"
            error={fieldErrors.recoveryCode}
          >
            <TextField
              name="recoveryCode"
              id="login-recovery"
              type="text"
              autoComplete="off"
              placeholder="e.g. A1B2C3D4E5"
              disabled={busy || !ready}
              maxLength={32}
            />
          </FormField>
          <div className="flex gap-2">
            <Button loading={busy} disabled={!ready}>
              {busy ? 'Verifying…' : 'Verify & Continue'}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setNeedsMfa(false);
                setError('');
                setFieldErrors({});
              }}
            >
              Back
            </Button>
          </div>
        </>
      )}

      {error && (
        <p role="alert" className="error mt-3">
          {error}
        </p>
      )}
    </form>
  );
}
