'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useToast } from './toast-provider';

export function FirstLoginPasswordBanner({ mustChangePassword }: { mustChangePassword?: boolean }) {
  const [dismissed, setDismissed] = useState(false);
  const notify = useToast();
  const router = useRouter();

  useEffect(() => {
    if (mustChangePassword && !dismissed) {
      notify(
        'Welcome to Scott Science College! For your account security, please update your temporary password.',
        'warning',
        {
          duration: 8000,
          key: 'first-login-welcome',
          action: {
            label: 'Change Password Now',
            onClick: () => {
              router.push('/account');
            },
          },
        },
      );
    }
  }, [mustChangePassword, dismissed, notify, router]);

  if (!mustChangePassword || dismissed) return null;

  return (
    <div
      className="first-login-banner"
      role="status"
      aria-label="First-time login security advisory"
    >
      <div className="first-login-banner__content">
        <span className="first-login-banner__icon" aria-hidden="true">
          🛡️
        </span>
        <div className="first-login-banner__text">
          <strong>Security Action Recommended: Update Temporary Password</strong>
          <p>
            Welcome to Scott Science College. You are currently signed in with a temporary password.
            Please establish your personal password to safeguard your records.
          </p>
        </div>
      </div>
      <div className="first-login-banner__actions">
        <Link href="/account" className="button primary first-login-banner__btn">
          Change Password Now
        </Link>
        <button
          type="button"
          className="button secondary first-login-banner__dismiss"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss banner"
        >
          Later
        </button>
      </div>
    </div>
  );
}
