'use client';
import { clientFetch } from '@/lib/client-request';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormField, TextField } from '@/components/ui/primitives';
import { Alert } from '@/components/ui/alert';
import { useEditorReady } from './use-editor-ready';
import Link from 'next/link';
export function AccountPassword() {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [failed, setFailed] = useState(false),
    [done, setDone] = useState(false),
    ready = useEditorReady();
  return (
    <form
      method="post"
      className="inquiry-form narrow"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget,
          data = new FormData(form);
        setBusy(true);
        try {
          const result = await (
            await clientFetch('/api/editor/account/password', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(Object.fromEntries(data)),
            })
          ).json();
          if (!result.success) throw new Error(result.error.message);
          form.reset();
          setDone(true);
          setFailed(false);
          setMessage('Password updated. All editorial sessions have expired. Sign in again.');
        } catch (error) {
          setFailed(true);
          setMessage(error instanceof Error ? error.message : 'Unable to update. Try again.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={busy || !ready || done} className="inquiry-fields">
        <legend>Change your password</legend>
        <FormField id="current-password" label="Current password">
          <TextField
            id="current-password"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
          />
        </FormField>
        <FormField id="new-password" label="New password (at least 14 characters)">
          <TextField
            id="new-password"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={14}
            maxLength={128}
          />
        </FormField>
        <Button>{busy ? 'Updating…' : 'Update password and sign out'}</Button>
      </fieldset>
      {message && (
        <Alert
          title={failed ? 'Password not updated' : 'Account updated'}
          tone={failed ? 'error' : 'success'}
        >
          <p>{message}</p>
          {done && <Link href="/studio">Sign in again</Link>}
        </Alert>
      )}
    </form>
  );
}
