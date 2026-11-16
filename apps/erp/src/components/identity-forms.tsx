'use client';
import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { WorkspaceShell } from './workspace-shell';
import { domainApi } from './domain-forms';
import { QRCode } from './qr-code';
import { useToast } from './toast-provider';
import { formatFriendlyError } from '@/lib/friendly-error';
import type { sessionView } from '@/server/identity/auth';
type Me = Awaited<ReturnType<typeof sessionView>>;
let resetToken = '';
const resetListeners = new Set<() => void>();
function subscribeReset(listener: () => void) {
  resetListeners.add(listener);
  const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
  if (token) {
    resetToken = token;
    window.history.replaceState(null, '', '/reset-password');
    queueMicrotask(listener);
  }
  return () => {
    resetListeners.delete(listener);
  };
}
function clearResetToken() {
  resetToken = '';
  for (const listener of resetListeners) listener();
}
const noopSubscribe = () => () => {};
function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
function api<T>(
  path: string,
  input?: unknown,
  csrf?: string,
  method = input === undefined ? 'GET' : 'POST',
): Promise<T> {
  return domainApi<T>('identity', path, input, csrf, method);
}
function Feedback({ error, message }: { error: string; message: string }) {
  return (
    <>
      {error && (
        <p className="status error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="status" role="status">
          {message}
        </p>
      )}
    </>
  );
}
export function SignInForm() {
  const hydrated = useHydrated();
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const me = await api<Me>('login', {
        email: data.get('email'),
        password: data.get('password'),
      });
      clearResetToken();
      router.replace(me.needsMfa ? '/account' : '/dashboard');
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <form method="post" action="/api/identity/form-unavailable" onSubmit={submit}>
      <Feedback error={error} message="" />
      <label htmlFor="email">Account email</label>
      <input
        id="email"
        name="email"
        type="email"
        required
        autoComplete="username"
        maxLength={180}
      />
      <label htmlFor="password">Password</label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        maxLength={128}
      />
      <button disabled={!hydrated || busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <p>
        <Link href="/forgot-password">Reset your password</Link>
      </p>
    </form>
  );
}
export function ResetForm({ complete = false }: { complete?: boolean }) {
  const hydrated = useHydrated();
  const token = useSyncExternalStore(
      complete ? subscribeReset : noopSubscribe,
      () => (complete ? resetToken : ''),
      () => '',
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      data = new FormData(form);
    setBusy(true);
    setError('');
    try {
      const result = await api<{ message: string }>(
        complete ? 'password/reset' : 'password/request-reset',
        complete ? { token, password: data.get('password') } : { email: data.get('email') },
      );
      setMessage(result.message);
      if (complete) {
        clearResetToken();
        form.reset();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form method="post" action="/api/identity/form-unavailable" onSubmit={submit}>
      <Feedback error={error} message={message} />
      {complete ? (
        <>
          <p>Open the expiring link sent to your email.</p>
          <label htmlFor="new-password">New password</label>
          <input
            id="new-password"
            name="password"
            type="password"
            required
            minLength={15}
            maxLength={128}
            autoComplete="new-password"
          />
          {!token && !message && (
            <p role="status">No reset token is available. Request a new link.</p>
          )}
        </>
      ) : (
        <>
          <label htmlFor="reset-email">Account email</label>
          <input id="reset-email" name="email" type="email" required autoComplete="username" />
        </>
      )}
      <button disabled={!hydrated || busy || (complete && !token)}>
        {busy ? 'Working…' : complete ? 'Set new password' : 'Request reset link'}
      </button>
      <p>
        <Link href="/sign-in">Return to sign in</Link>
      </p>
    </form>
  );
}
export function AccountSecurity({
  initial,
  dashboardStepUp = false,
}: {
  initial: Me;
  dashboardStepUp?: boolean;
}) {
  const hydrated = useHydrated();
  const router = useRouter();
  const [dashboardVerified, setDashboardVerified] = useState(false);
  const notify = useToast();
  const [me, setMe] = useState(initial),
    [enrollment, setEnrollment] = useState<{ secret: string; uri: string } | null>(null),
    [codes, setCodes] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  async function action(path: string, data: unknown) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await api<Me & { recoveryCodes?: string[] }>(path, data, me.csrf);
      if (result.csrf) setMe(result);
      else setMe(await api<Me>('session'));
      if (result.recoveryCodes) setCodes(result.recoveryCodes);
      setMessage('Saved securely.');
      notify('Account settings updated successfully.', 'success');
      return true;
    } catch (e) {
      const friendly = formatFriendlyError(e);
      setError(friendly.message);
      notify(friendly.message, 'error');
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function mfaSubmit(e: FormEvent<HTMLFormElement>, path: string) {
    e.preventDefault();
    const form = e.currentTarget;
    const success = await action(path, { code: new FormData(form).get('code') });
    if (success) {
      setEnrollment(null);
      form.reset();
      setDashboardVerified(true);
      setMessage(
        'Authenticator verified. You can return to Dashboard; permissions are checked again there.',
      );
      router.refresh();
    }
  }
  return (
    <WorkspaceShell
      me={me}
      title="Account & security"
      eyebrow="PRIVATE ACCOUNT"
      guide="Manage your personal account settings and password."
    >
      <h2>{me.displayName}</h2>
      <p>
        {me.email} · {me.roles.join(', ')}
      </p>
      <Feedback error={error} message={message} />
      {me.needsMfa && (
        <p className="status">
          Protected access is locked until you complete MFA. Only your own security settings are
          available.
        </p>
      )}
      {dashboardStepUp && !dashboardVerified && (
        <div className="status">
          <p>
            Your dashboard requested a fresh authenticator code for its access-review summary. Being
            signed in and having recently verified MFA are separate checks.
          </p>
          <p>Enter a new, unused code below, then continue to Dashboard. No permissions change.</p>
        </div>
      )}
      {!me.needsMfa && (!dashboardStepUp || dashboardVerified) && (
        <div className="status">
          <p>
            Protected access is unlocked. Your assigned pages are available; each action still
            checks your permissions.
          </p>
          <Link className="button" href="/dashboard" prefetch={false}>
            Continue to Dashboard
          </Link>
        </div>
      )}
      <section aria-labelledby="mfa-title">
        <h2 id="mfa-title">Multi-factor authentication</h2>
        <p>
          {me.mfaEnabled
            ? me.needsMfa
              ? 'Enter a single-use authenticator code to unlock protected access. Use a saved recovery code if you lose your device.'
              : 'MFA is verified for this session. Verify again only when a sensitive action requests a fresh code. Codes are single-use.'
            : 'Add a time-based authenticator. Clerk and Principal accounts must enroll before privileged access.'}
        </p>
        {!me.mfaEnabled && !enrollment && (
          <form
            method="post"
            action="/api/identity/form-unavailable"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const password = new FormData(form).get('password');
              setBusy(true);
              setError('');
              try {
                setEnrollment(await api('mfa/enroll', { password }, me.csrf));
                form.reset();
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label htmlFor="mfa-password">Confirm current password</label>
            <input
              id="mfa-password"
              name="password"
              type="password"
              autoComplete="current-password"
              maxLength={128}
              required
            />
            <button disabled={!hydrated || busy}>Set up authenticator</button>
          </form>
        )}
        {enrollment && (
          <div className="mfa-enrollment-card">
            <p>
              Scan this QR code with your authenticator app (such as Google Authenticator, Microsoft
              Authenticator, or 1Password):
            </p>
            <div className="mfa-qr-container">
              <QRCode
                value={enrollment.uri}
                size={200}
                alt="Scott ERP Authenticator Setup QR Code"
              />
            </div>
            <p>
              Or add this manual key to your authenticator as a time-based account named Scott ERP
              if your camera cannot scan:
            </p>
            <code className="secret">{enrollment.secret}</code>
            <small>SHA1 · 6 digits · 30 seconds. Setup expires in 10 minutes.</small>
          </div>
        )}
        {(me.mfaEnabled || enrollment) && (
          <form
            method="post"
            action="/api/identity/form-unavailable"
            onSubmit={(e) => void mfaSubmit(e, enrollment ? 'mfa/confirm' : 'mfa/verify')}
          >
            <label htmlFor="mfa-code">Authenticator code</label>
            <input
              id="mfa-code"
              name="code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              minLength={6}
              maxLength={6}
              autoComplete="one-time-code"
              required
            />
            <button disabled={!hydrated || busy}>
              {enrollment
                ? 'Confirm enrollment'
                : me.needsMfa
                  ? 'Verify authenticator'
                  : 'Verify again for a sensitive action'}
            </button>
          </form>
        )}
        {me.mfaEnabled && (
          <form
            method="post"
            action="/api/identity/form-unavailable"
            onSubmit={(e) => void mfaSubmit(e, 'mfa/recover')}
          >
            <label htmlFor="recovery-code">Recovery code</label>
            <input
              id="recovery-code"
              name="code"
              autoComplete="off"
              minLength={24}
              maxLength={24}
              required
            />
            <button disabled={!hydrated || busy}>Use recovery code</button>
          </form>
        )}
        {codes.length > 0 && (
          <div className="status">
            <h3>Save your recovery codes now</h3>
            <p>Each code works once after password sign-in. They will not be shown again.</p>
            <ul>
              {codes.map((c) => (
                <li key={c}>
                  <code>{c}</code>
                </li>
              ))}
            </ul>
            <button onClick={() => setCodes([])}>I saved these codes</button>
          </div>
        )}
      </section>
      {!me.needsMfa && (
        <section aria-labelledby="password-title">
          <h2 id="password-title">Change password</h2>
          <p>Use 15–128 characters. Other sessions and outstanding reset links will be revoked.</p>
          <form
            method="post"
            action="/api/identity/form-unavailable"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget,
                data = new FormData(form);
              if (
                await action('password/change', {
                  currentPassword: data.get('current'),
                  password: data.get('password'),
                })
              )
                form.reset();
            }}
          >
            <label htmlFor="current-password">Current password</label>
            <input
              id="current-password"
              name="current"
              type="password"
              autoComplete="current-password"
              required
              maxLength={128}
            />
            <label htmlFor="changed-password">New password</label>
            <input
              id="changed-password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={15}
              maxLength={128}
              required
            />
            <button disabled={!hydrated || busy}>Change password</button>
          </form>
        </section>
      )}
    </WorkspaceShell>
  );
}
const roles = ['Student', 'Teacher', 'Clerk', 'Principal', 'Staff'] as const;
type Account = {
  id: string;
  email: string;
  displayName: string;
  enabled: boolean;
  version: number;
};
export function AccountManager({ me }: { me: Me }) {
  const hydrated = useHydrated();
  const [rows, setRows] = useState<Account[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  useEffect(() => {
    let alive = true;
    api<Account[]>('accounts')
      .then((v) => {
        if (alive) setRows(v);
      })
      .catch((e) => {
        if (alive) setError((e as Error).message);
      });
    return () => {
      alive = false;
    };
  }, []);
  async function refresh() {
    setRows(await api<Account[]>('accounts'));
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      data = new FormData(form);
    setBusy(true);
    setError('');
    try {
      await api(
        'accounts',
        {
          email: data.get('email'),
          displayName: data.get('displayName'),
          password: data.get('password'),
          roles: [{ role: data.get('role') }],
        },
        me.csrf,
      );
      setMessage('Account created. Deliver its initial credentials securely.');
      form.reset();
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <WorkspaceShell
      me={me}
      title="Manage user accounts"
      eyebrow="USER ACCOUNTS"
      guide="Manage authorized system accounts and assigned user roles."
    >
      <Feedback error={error} message={message} />
      <p>
        Manage authorized user accounts and assigned roles. Student and guardian access is
        provisioned through the student registry.
      </p>
      <h2>Create an account</h2>
      <form method="post" action="/api/identity/form-unavailable" onSubmit={submit}>
        <label htmlFor="display-name">Display name</label>
        <input id="display-name" name="displayName" required minLength={2} maxLength={80} />
        <label htmlFor="account-email">Email address</label>
        <input id="account-email" name="email" type="email" required />
        <small>Institutional or authorized email address.</small>
        <label htmlFor="initial-password">Initial password</label>
        <input
          id="initial-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={15}
          maxLength={128}
        />
        <label htmlFor="role">Initial role</label>
        <select id="role" name="role">
          {roles.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <button disabled={!hydrated || busy}>Create account</button>
      </form>
      <h2>Active accounts</h2>
      {!rows.length && !error && <p role="status">Loading accounts…</p>}
      <div className="table-wrap" tabIndex={0} role="region" aria-label="User accounts">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Status</th>
              <th>Access</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.displayName}</td>
                <td>{row.email}</td>
                <td>{row.enabled ? 'Enabled' : 'Disabled'}</td>
                <td>
                  {row.id === me.id ? (
                    'Current account'
                  ) : (
                    <button
                      disabled={!hydrated || busy}
                      onClick={async () => {
                        setBusy(true);
                        setError('');
                        try {
                          await api(
                            `accounts/${row.id}`,
                            { expectedVersion: row.version, enabled: !row.enabled },
                            me.csrf,
                            'PATCH',
                          );
                          setMessage('Account status saved and existing sessions revoked.');
                          await refresh();
                        } catch (e) {
                          setError((e as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {row.enabled ? 'Disable' : 'Enable'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Change an account’s roles</h2>
      <p>
        Choose an account and its complete replacement role set. Saving revokes its existing
        sessions. Another authorized person must manage your own privileges.
      </p>
      <form
        method="post"
        action="/api/identity/form-unavailable"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            data = new FormData(form);
          setBusy(true);
          setError('');
          try {
            await api(
              `accounts/${data.get('accountId')}`,
              {
                expectedVersion: rows.find((r) => r.id === data.get('accountId'))?.version,
                roles: data.getAll('roles').map((role) => ({ role })),
              },
              me.csrf,
              'PATCH',
            );
            setMessage('Roles saved; account must sign in again.');
            form.reset();
            await refresh();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label htmlFor="account-id">Account</label>
        <select id="account-id" name="accountId" required>
          {rows
            .filter((r) => r.id !== me.id)
            .map((r) => (
              <option key={r.id} value={r.id}>
                {r.displayName} · {r.email}
              </option>
            ))}
        </select>
        <fieldset>
          <legend>New roles</legend>
          {roles.map((r) => (
            <label className="check" key={r}>
              <input type="checkbox" name="roles" value={r} />
              {r}
            </label>
          ))}
        </fieldset>
        <button disabled={!hydrated || busy}>Save roles</button>
      </form>
    </WorkspaceShell>
  );
}
