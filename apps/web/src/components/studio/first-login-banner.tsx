'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/components/ui/toast-provider';

export function StudioFirstLoginBanner({ mustChangePassword }: { mustChangePassword?: boolean }) {
  const [dismissed, setDismissed] = useState(false);
  const notify = useToast();

  useEffect(() => {
    if (mustChangePassword && !dismissed) {
      notify(
        'Welcome to Editorial Studio! Please update your temporary password to secure your editorial privileges.',
        'warning',
        { duration: 8000, key: 'studio-first-login' },
      );
    }
  }, [mustChangePassword, dismissed, notify]);

  if (!mustChangePassword || dismissed) return null;

  return (
    <div
      className="studio-first-login-banner"
      role="status"
      aria-label="First-time login security advisory"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        backgroundColor: '#fffbeb',
        border: '1px solid #fde68a',
        borderRadius: '8px',
        padding: '14px 20px',
        marginBottom: '20px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <span style={{ fontSize: '20px' }} aria-hidden="true">
          🛡️
        </span>
        <div>
          <strong style={{ display: 'block', fontSize: '14px', color: '#92400e' }}>
            Action Recommended: Set Your Personal Password
          </strong>
          <span style={{ fontSize: '13px', color: '#78350f' }}>
            You are signed in using a temporary editorial password. Please update your password in
            Account Settings.
          </span>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <Link
          href="/studio/account"
          style={{
            backgroundColor: '#176b9d',
            color: '#fff',
            padding: '6px 14px',
            borderRadius: '6px',
            fontSize: '13px',
            fontWeight: 600,
            textDecoration: 'none',
          }}
        >
          Change Password
        </Link>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          style={{
            background: 'transparent',
            border: 'none',
            color: '#92400e',
            fontSize: '13px',
            cursor: 'pointer',
            padding: '6px 8px',
          }}
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
