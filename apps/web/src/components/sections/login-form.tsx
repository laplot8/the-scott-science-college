'use client';
import { clientFetch } from '@/lib/client-request';
import { useClientReady } from '@/components/ui/use-client-ready';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
export function LoginForm() {
  const router = useRouter();
  const ready = useClientReady();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      method="post"
      action="/api/auth/login"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError('');
        const data = new FormData(event.currentTarget);
        try {
          const response = await clientFetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: data.get('email'), password: data.get('password') }),
          });
          const result = await response.json();
          if (result.success) router.refresh();
          else setError(result.error.message);
        } catch {
          setError('The sign-in service could not be reached.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <label htmlFor="login-email">Email</label>
      <noscript>
        <p className="notice">Enable JavaScript to sign in securely.</p>
      </noscript>
      <input
        name="email"
        id="login-email"
        type="email"
        autoComplete="username"
        required
        disabled={busy || !ready}
        maxLength={254}
      />
      <label htmlFor="password">Password</label>
      <input
        name="password"
        id="password"
        type="password"
        autoComplete="current-password"
        required
        disabled={busy || !ready}
        maxLength={128}
      />
      <Button loading={busy} disabled={!ready}>
        {busy ? 'Signing in…' : 'Sign in'}
      </Button>
      <p role="alert" className="error">
        {error}
      </p>
    </form>
  );
}
