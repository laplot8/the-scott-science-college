'use client';
import { clientFetch } from '@/lib/client-request';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Activity } from 'lucide-react';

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
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let ignore = false;
    clientFetch('/api/editor/activity?page=1')
      .then((res) => res.json())
      .then((result) => {
        if (!ignore && result.success) {
          setItems(result.data.items);
          setTotal(result.data.total);
          setLoaded(true);
        }
      })
      .catch((error) => {
        if (ignore) return;
        setError(error instanceof Error ? error.message : 'Could not load records. Please retry.');
      });
    return () => {
      ignore = true;
    };
  }, []);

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
    <section className="private-desk" style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div className="studio-card" style={{ padding: 24, marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: '#e0f2fe',
              color: 'var(--studio-blue)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Activity size={20} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--studio-navy)' }}>
              Editorial Activity & Audit Trail
            </h2>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--studio-text-subtle)' }}>
              Attributed audit log of changes, logins, reviews, and publications.
            </p>
          </div>
        </div>

        <p
          style={{
            fontSize: '0.86rem',
            color: 'var(--studio-text-muted)',
            lineHeight: 1.5,
            margin: '0 0 16px',
          }}
        >
          Editor-attributed request audit. Bodies, passwords, customer details and live tokens are
          excluded. &ldquo;Attempted&rdquo; means a final result was not recorded; check the saved
          record before retrying.
        </p>

        <Button disabled={busy} onClick={() => void load()}>
          Load activity
        </Button>
      </div>

      {error && (
        <div style={{ marginBottom: 20 }}>
          <Alert title="Activity unavailable" tone="error">
            <p>{error}</p>
          </Alert>
        </div>
      )}

      {loaded && !items.length && (
        <div
          className="studio-card"
          style={{ padding: 32, textAlign: 'center', color: 'var(--studio-text-subtle)' }}
        >
          <p style={{ margin: 0 }}>No activity recorded.</p>
        </div>
      )}

      {items.length > 0 && (
        <div className="studio-card" style={{ padding: 24, marginBottom: 24 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: '1rem', color: 'var(--studio-navy)' }}>
            Recorded Activity ({total} actions logged)
          </h3>
          <ol style={{ padding: 0, margin: 0, listStyle: 'none' }}>
            {items.map((item) => {
              const isSuccess =
                item.outcome.toLowerCase() === 'success' ||
                item.outcome.toLowerCase() === 'allowed' ||
                /^2\d\d$/.test(item.outcome);
              return (
                <li
                  key={item._id}
                  style={{
                    padding: '12px 0',
                    borderBottom: '1px solid var(--studio-border)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <p style={{ margin: 0, fontSize: '0.9rem' }}>
                      <strong style={{ color: 'var(--studio-navy)' }}>
                        {item.method} {item.path}
                      </strong>{' '}
                      ·{' '}
                      <span
                        style={{
                          fontSize: '0.78rem',
                          padding: '2px 6px',
                          borderRadius: 4,
                          fontWeight: 600,
                          background: isSuccess ? '#f0fdf4' : '#fef2f2',
                          color: isSuccess ? '#166534' : '#991b1b',
                          textTransform: 'capitalize',
                        }}
                      >
                        {item.outcome}
                      </span>
                    </p>
                  </div>
                  <p
                    style={{
                      margin: '4px 0 0',
                      fontSize: '0.82rem',
                      color: 'var(--studio-text-subtle)',
                    }}
                  >
                    {new Date(item.createdAt).toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })}{' '}
                    (Pakistan time) · editor {item.actorId}
                    {item.resourceId ? ` · record ${item.resourceId}` : ''}
                  </p>
                </li>
              );
            })}
          </ol>

          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            {page > 1 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void load(page - 1)}
                disabled={busy}
              >
                Previous activity
              </Button>
            )}
            {page * 30 < total && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void load(page + 1)}
                disabled={busy}
              >
                Next activity
              </Button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
