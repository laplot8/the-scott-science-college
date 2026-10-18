'use client';
import { clientFetch } from '@/lib/client-request';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
type Item = {
  _id: string;
  actorId: string;
  path: string;
  method: string;
  outcome: string;
  resourceId?: string;
  createdAt: string;
};
export function ActivityDesk() {
  const [items, setItems] = useState<Item[]>([]),
    [page, setPage] = useState(1),
    [total, setTotal] = useState(0),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [loaded, setLoaded] = useState(false);
  async function load(next = page) {
    setBusy(true);
    try {
      const result = await (await clientFetch(`/api/editor/activity?page=${next}`)).json();
      if (!result.success) throw new Error(result.error.message);
      setItems(result.data.items);
      setPage(next);
      setTotal(result.data.total);
      setLoaded(true);
      setError('');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Service unavailable. Retry.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="private-desk">
      <p>
        Editor-attributed request audit. Bodies, passwords, customer details and live tokens are
        excluded. “Attempted” means a final result was not recorded; check the saved record before
        retrying.
      </p>
      <Button disabled={busy} onClick={() => void load()}>
        Load activity
      </Button>
      {error && (
        <Alert title="Activity unavailable" tone="error">
          <p>{error}</p>
        </Alert>
      )}
      {loaded && !items.length && <p>No activity recorded.</p>}
      <ol>
        {items.map((item) => (
          <li key={item._id}>
            <p>
              <strong>
                {item.method} {item.path}
              </strong>{' '}
              · {item.outcome}
            </p>
            <p>
              {new Date(item.createdAt).toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })}{' '}
              (Pakistan time) · editor {item.actorId}
              {item.resourceId ? ` · record ${item.resourceId}` : ''}
            </p>
          </li>
        ))}
      </ol>
      {page > 1 && (
        <Button onClick={() => void load(page - 1)} disabled={busy}>
          Previous activity
        </Button>
      )}
      {page * 30 < total && (
        <Button onClick={() => void load(page + 1)} disabled={busy}>
          Next activity
        </Button>
      )}
    </section>
  );
}
