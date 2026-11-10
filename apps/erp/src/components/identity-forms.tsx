'use client';
import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { WorkspaceShell } from './workspace-shell';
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
async function api<T>(
  path: string,
  input?: unknown,
  csrf?: string,
  method = input === undefined ? 'GET' : 'POST',
): Promise<T> {
  const response = await fetch(`/api/identity/${path}`, {
    method,
    credentials: 'same-origin',
    headers: {
      ...(input !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
    },
    ...(input !== undefined ? { body: JSON.stringify(input) } : {}),
  });
  const body = (await response.json()) as { ok: boolean; data: T; error?: { message: string } };
  if (!response.ok || !body.ok)
    throw new Error(body.error?.message ?? 'Request failed. Please try again.');
  return body.data;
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
      await api('login', {
        email: data.get('email'),
        password: data.get('password'),
      });
      clearResetToken();
      router.replace('/dashboard');
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <form method="post" action="/api/identity/form-unavailable" onSubmit={submit}>
      <Feedback error={error} message="" />
      <label htmlFor="email">Synthetic account email</label>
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
          <p>Open the expiring link from the local mail sink.</p>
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
          <label htmlFor="reset-email">Synthetic account email</label>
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
export function AccountSecurity({ initial }: { initial: Me }) {
  const hydrated = useHydrated();
  const [me, setMe] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  async function changePassword(data: {
    currentPassword: FormDataEntryValue | null;
    password: FormDataEntryValue | null;
  }) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      setMe(await api<Me>('password/change', data, me.csrf));
      setMessage('Saved securely.');
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <WorkspaceShell me={me} title="Account & security" eyebrow="PRIVATE ACCOUNT">
      <h2>{me.displayName}</h2>
      <p>
        {me.email} · {me.roles.join(', ')}
      </p>
      <Feedback error={error} message={message} />
      <Link className="button" href="/dashboard" prefetch={false}>
        Continue to Dashboard
      </Link>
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
              await changePassword({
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
      setMessage('Synthetic account created. Deliver its password privately.');
      form.reset();
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <WorkspaceShell me={me} title="Manage synthetic accounts" eyebrow="PRIVATE ACCOUNT">
      <Feedback error={error} message={message} />
      <p>
        Local synthetic identities only. No student academic or financial records are created here.
      </p>
      <h2>Create a demo account</h2>
      <form method="post" action="/api/identity/form-unavailable" onSubmit={submit}>
        <label htmlFor="display-name">Display name</label>
        <input id="display-name" name="displayName" required minLength={2} maxLength={80} />
        <label htmlFor="account-email">Synthetic email</label>
        <input id="account-email" name="email" type="email" required />
        <small>Use a .test or .invalid address.</small>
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
      <h2>Latest demo accounts</h2>
      {!rows.length && !error && <p role="status">Loading accounts…</p>}
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Demo accounts">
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
