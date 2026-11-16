'use client';

import { useState } from 'react';
import { clientFetch } from '@/lib/client-request';
import { Button } from '@/components/ui/button';
import { FormField, TextField, RequiredNote } from '@/components/ui/primitives';
import { Alert } from '@/components/ui/alert';
import { QRCode } from '@/components/ui/qr-code';
import { useEditorReady } from './use-editor-ready';

interface AccountMfaProps {
  initialMfaEnabled?: boolean;
}

export function AccountMfa({ initialMfaEnabled = false }: AccountMfaProps) {
  const ready = useEditorReady();
  const [mfaActive, setMfaActive] = useState(initialMfaEnabled);
  const [setupData, setSetupData] = useState<{
    secret: string;
    otpauthUri: string;
    recoveryCodes: string[];
  } | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleStartSetup = async () => {
    setError('');
    setSuccessMsg('');
    setBusy(true);
    try {
      const res = await clientFetch('/api/auth/mfa/setup', {
        method: 'POST',
      });
      const result = await res.json();
      if (!result.success) throw new Error(result.error.message);
      setSetupData(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start authenticator setup.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyCode.trim() || verifyCode.trim().length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await clientFetch('/api/auth/mfa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: verifyCode.trim() }),
      });
      const result = await res.json();
      if (!result.success) throw new Error(result.error.message);
      setMfaActive(true);
      setSetupData(null);
      setSuccessMsg(
        'Authenticator application verified and Multi-Factor Authentication is active.',
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Verification failed. Check your code and try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="inquiry-form narrow mt-8 border-t pt-6">
      <h2 className="text-xl font-bold text-slate-900 mb-2">Two-Factor Authentication (MFA)</h2>
      <p className="text-sm text-slate-600 mb-4">
        Protect your administrative editorial account using standard Time-based One-Time Passwords
        (TOTP). Compatible with Google Authenticator, Microsoft Authenticator, Apple Passwords, and
        Authy.
      </p>

      {successMsg && (
        <Alert title="Authentication Updated" tone="success">
          {successMsg}
        </Alert>
      )}

      {error && (
        <Alert title="Authentication Error" tone="error">
          {error}
        </Alert>
      )}

      {mfaActive && !setupData ? (
        <div className="rounded-lg bg-emerald-50 p-4 border border-emerald-200">
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-emerald-600"></span>
            <span className="font-semibold text-emerald-900">MFA is Active</span>
          </div>
          <p className="text-xs text-emerald-700 mt-1">
            Your account requires TOTP codes during sign-in and for sensitive publishing operations.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-3 text-xs"
            onClick={handleStartSetup}
            disabled={busy || !ready}
          >
            Reconfigure Authenticator App
          </Button>
        </div>
      ) : !setupData ? (
        <div className="rounded-lg bg-amber-50 p-4 border border-amber-200">
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-amber-600"></span>
            <span className="font-semibold text-amber-900">MFA is Required for Administrators</span>
          </div>
          <p className="text-xs text-amber-800 mt-1 mb-3">
            To publish articles, manage faculty, and access private college inquiries, you must bind
            an authenticator app.
          </p>
          <Button type="button" onClick={handleStartSetup} disabled={busy || !ready}>
            {busy ? 'Generating Secret…' : 'Configure Authenticator App'}
          </Button>
        </div>
      ) : (
        <div className="space-y-6 bg-slate-50 p-5 rounded-lg border border-slate-200">
          <div className="flex flex-col items-center sm:flex-row sm:items-start gap-6">
            <div className="bg-white p-3 rounded-lg border shadow-xs flex-shrink-0">
              <QRCode value={setupData.otpauthUri} size={180} />
            </div>
            <div className="space-y-2 text-sm text-slate-700">
              <h3 className="font-semibold text-slate-900 text-base">Scan this QR Code</h3>
              <p>
                Open your authenticator application (Google Authenticator, Microsoft Authenticator,
                Authy, or Apple Passwords) and scan the QR code.
              </p>
              <div className="pt-2">
                <span className="text-xs font-medium text-slate-500 block">Manual Key Entry:</span>
                <code className="text-xs font-mono bg-slate-200 px-2 py-1 rounded select-all block mt-1 break-all">
                  {setupData.secret}
                </code>
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900 mb-1">Emergency Recovery Codes</h4>
            <p className="text-xs text-slate-600 mb-2">
              Save these one-time recovery codes in a secure location. Each code can only be used
              once if you lose access to your device.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white p-3 rounded border font-mono text-xs text-slate-800 text-center">
              {setupData.recoveryCodes.map((code, i) => (
                <div
                  key={i}
                  className="py-1 bg-slate-50 rounded border border-slate-100 select-all"
                >
                  {code}
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleVerify} className="space-y-4 pt-2">
            <RequiredNote />
            <FormField id="mfa-verify-code" label="Enter 6-Digit Authenticator Code" required>
              <TextField
                id="mfa-verify-code"
                name="code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="123456"
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                disabled={busy}
                required
                aria-required="true"
                className="font-mono text-center tracking-widest text-lg"
              />
            </FormField>
            <div className="flex gap-2">
              <Button type="submit" disabled={busy || verifyCode.trim().length !== 6}>
                {busy ? 'Verifying…' : 'Confirm & Activate MFA'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setSetupData(null)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
