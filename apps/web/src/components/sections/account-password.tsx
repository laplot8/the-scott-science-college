'use client';
import { clientFetch } from '@/lib/client-request';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormField, TextField, RequiredNote } from '@/components/ui/primitives';
import { Alert } from '@/components/ui/alert';
import { useEditorReady } from './use-editor-ready';
import Link from 'next/link';
export function AccountPassword() {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [failed, setFailed] = useState(false),
    [fieldErrors, setFieldErrors] = useState<Record<string, string>>({}),
    [done, setDone] = useState(false),
    ready = useEditorReady();
  return (
    <form
      method="post"
      className="inquiry-form narrow"
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();
        setFieldErrors({});
        setMessage('');

        const form = event.currentTarget,
          data = new FormData(form),
          currentPassword = String(data.get('currentPassword') ?? ''),
          newPassword = String(data.get('newPassword') ?? '');

        const errors: Record<string, string> = {};
        if (!currentPassword) {
          errors.currentPassword = 'Enter your current password.';
        }
        if (!newPassword) {
          errors.newPassword = 'Enter your new password.';
        } else if (newPassword.length < 14) {
          errors.newPassword = 'New password must be at least 14 characters.';
        }

        if (Object.keys(errors).length > 0) {
          setFieldErrors(errors);
          const firstKey = Object.keys(errors)[0];
          document
            .getElementById(firstKey === 'currentPassword' ? 'current-password' : 'new-password')
            ?.focus();
          return;
        }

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
        <RequiredNote />
        <FormField
          id="current-password"
          label="Current password"
          required
          error={fieldErrors.currentPassword}
        >
          <TextField
            id="current-password"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
            aria-required="true"
            maxLength={128}
            aria-invalid={!!fieldErrors.currentPassword}
            aria-describedby={fieldErrors.currentPassword ? 'current-password-error' : undefined}
            onChange={() => {
              if (fieldErrors.currentPassword)
                setFieldErrors((prev) => ({ ...prev, currentPassword: '' }));
            }}
          />
        </FormField>
        <FormField
          id="new-password"
          label="New password (at least 14 characters)"
          required
          error={fieldErrors.newPassword}
        >
          <TextField
            id="new-password"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            required
            aria-required="true"
            minLength={14}
            maxLength={128}
            aria-invalid={!!fieldErrors.newPassword}
            aria-describedby={fieldErrors.newPassword ? 'new-password-error' : undefined}
            onChange={() => {
              if (fieldErrors.newPassword) setFieldErrors((prev) => ({ ...prev, newPassword: '' }));
            }}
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
