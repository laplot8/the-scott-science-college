'use client';
import { clientFetch } from '@/lib/client-request';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { FormField, TextField, Textarea, Select, RequiredNote } from '@/components/ui/primitives';
import { Alert } from '@/components/ui/alert';
import { useToast } from '@/components/ui/toast-provider';
import { StudioStatusBadge } from '@/components/studio/studio-status-badge';
import { Mail } from 'lucide-react';

type Summary = { reference: string; subject: string; status: string; createdAt: string };
type Detail = Summary & {
  name: string;
  email: string;
  phone: string;
  message: string;
  version: number;
  history: { at: string; actorId: string; status: string; note: string }[];
};

export function InquiryDesk() {
  const [items, setItems] = useState<Summary[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [status, setStatus] = useState('');
  const [reviewStatus, setReviewStatus] = useState('received');
  const [note, setNote] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const notify = useToast();

  useEffect(() => {
    let ignore = false;
    clientFetch('/api/editor/inquiries?page=1')
      .then((res) => res.json())
      .then((result) => {
        if (!ignore && result.success) {
          setItems(result.data.items);
          setTotal(result.data.total);
          setPage(1);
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

  async function load(ref = '', next = page) {
    setBusy(true);
    try {
      const result = await (
        await clientFetch(
          `/api/editor/inquiries?reference=${encodeURIComponent(ref)}&status=${status}&page=${next}`,
        )
      ).json();
      if (!result.success) throw new Error(result.error.message);
      if (ref) {
        setDetail(result.data);
        setReviewStatus(result.data.status);
        setNote('');
      } else {
        setItems(result.data.items);
        setTotal(result.data.total);
        setPage(next);
        setLoaded(true);
      }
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
            <Mail size={20} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--studio-navy)' }}>
              Confidential Website Inquiries
            </h2>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--studio-text-subtle)' }}>
              General admission inquiries, campus visit requests, and contact messages.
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
          Confidential website inquiries. Opening details is audited. Internal notes are not emailed
          to the sender. Retention or disposal requires the approved operator process.
        </p>

        <form
          method="post"
          className="directory-filters"
          onSubmit={(e) => {
            e.preventDefault();
            void load(reference, 1);
          }}
          style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}
        >
          <div style={{ flex: '1 1 200px' }}>
            <FormField id="inquiry-status" label="Filter inquiry status">
              <Select
                id="inquiry-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {['', 'received', 'in-review', 'closed'].map((v) => (
                  <option key={v} value={v}>
                    {v ? v.charAt(0).toUpperCase() + v.slice(1) : 'All statuses'}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <div style={{ flex: '1 1 280px' }}>
            <FormField id="inquiry-ref" label="Known inquiry reference (optional)">
              <TextField
                id="inquiry-ref"
                value={reference}
                maxLength={50}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. SC-..."
              />
            </FormField>
          </div>

          <Button disabled={busy}>Load inquiries</Button>
        </form>
      </div>

      {loaded && !items.length && (
        <div
          className="studio-card"
          style={{ padding: 32, textAlign: 'center', color: 'var(--studio-text-subtle)' }}
        >
          <p style={{ margin: 0 }}>No matching inquiries found.</p>
        </div>
      )}

      {items.length > 0 && (
        <div className="studio-card" style={{ padding: 20, marginBottom: 24 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '1rem', color: 'var(--studio-navy)' }}>
            Inquiry Records ({total} total)
          </h3>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {items.map((row) => (
              <li
                key={row.reference}
                style={{
                  borderBottom: '1px solid var(--studio-border)',
                  padding: '8px 0',
                }}
              >
                <Button
                  variant="text"
                  disabled={busy}
                  onClick={() => void load(row.reference)}
                  style={{
                    textAlign: 'left',
                    width: '100%',
                    justifyContent: 'flex-start',
                    fontSize: '0.88rem',
                    color:
                      detail?.reference === row.reference
                        ? 'var(--studio-blue)'
                        : 'var(--studio-navy)',
                    fontWeight: detail?.reference === row.reference ? 600 : 400,
                  }}
                >
                  {row.subject || 'Website inquiry'} · {row.status} · {row.reference}
                </Button>
              </li>
            ))}
          </ul>

          <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
            {page > 1 && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void load('', page - 1)}
              >
                Previous inquiries
              </Button>
            )}
            {page * 20 < total && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void load('', page + 1)}
              >
                Next inquiries
              </Button>
            )}
          </div>
        </div>
      )}

      {error && (
        <div style={{ marginBottom: 20 }}>
          <Alert title="Inquiry request failed" tone="error">
            <p>{error}</p>
          </Alert>
        </div>
      )}

      {detail && (
        <article className="card studio-card" style={{ padding: 24, marginBottom: 24 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 16,
              paddingBottom: 12,
              borderBottom: '1px solid var(--studio-border)',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--studio-navy)' }}>
                {detail.subject || 'Website inquiry'}
              </h2>
              <p
                style={{
                  margin: '2px 0 0',
                  fontSize: '0.82rem',
                  color: 'var(--studio-text-subtle)',
                }}
              >
                {detail.reference}
              </p>
            </div>
            <StudioStatusBadge state={detail.status} />
          </div>

          <dl
            style={{
              display: 'grid',
              gridTemplateColumns: '120px 1fr',
              gap: '8px 16px',
              fontSize: '0.86rem',
              margin: '0 0 16px',
              background: '#f8fafc',
              padding: 16,
              borderRadius: 8,
            }}
          >
            <dt style={{ fontWeight: 600, color: 'var(--studio-text-muted)' }}>Name</dt>
            <dd style={{ margin: 0 }}>{detail.name}</dd>
            <dt style={{ fontWeight: 600, color: 'var(--studio-text-muted)' }}>Email</dt>
            <dd style={{ margin: 0 }}>{detail.email}</dd>
            <dt style={{ fontWeight: 600, color: 'var(--studio-text-muted)' }}>Phone</dt>
            <dd style={{ margin: 0 }}>{detail.phone || 'Not supplied'}</dd>
          </dl>

          <h3 style={{ fontSize: '0.94rem', color: 'var(--studio-navy)', margin: '16px 0 8px' }}>
            Sender Message
          </h3>
          <p
            className="preserve-lines"
            style={{
              background: '#fff',
              border: '1px solid var(--studio-border)',
              borderRadius: 8,
              padding: 14,
              fontSize: '0.88rem',
              lineHeight: 1.5,
            }}
          >
            {detail.message}
          </p>

          <form
            method="post"
            className="inquiry-form"
            style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--studio-border)' }}
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const result = await (
                  await clientFetch('/api/editor/inquiries', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      reference: detail.reference,
                      version: detail.version,
                      status: reviewStatus,
                      note,
                    }),
                  })
                ).json();
                if (!result.success) throw new Error(result.error.message);
                setItems((rows) =>
                  rows.map((row) =>
                    row.reference === detail.reference ? { ...row, status: reviewStatus } : row,
                  ),
                );
                await load(detail.reference);
                notify('Inquiry review saved.', 'success');
              } catch (error) {
                setError(
                  error instanceof Error
                    ? error.message
                    : 'Unable to confirm the update. Reload before retrying.',
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            <fieldset
              disabled={busy}
              className="inquiry-fields"
              style={{ border: 'none', padding: 0, margin: 0 }}
            >
              <legend
                style={{
                  fontSize: '1rem',
                  fontWeight: 600,
                  color: 'var(--studio-navy)',
                  marginBottom: 12,
                }}
              >
                Internal review
              </legend>
              <RequiredNote />

              <FormField id="review-inquiry-status" label="Review status" required>
                <Select
                  id="review-inquiry-status"
                  value={reviewStatus}
                  required
                  aria-required="true"
                  onChange={(e) => setReviewStatus(e.target.value)}
                >
                  {['received', 'in-review', 'closed'].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </Select>
              </FormField>

              <div style={{ marginTop: 14 }}>
                <FormField id="inquiry-note" label="Internal inquiry note">
                  <Textarea
                    id="inquiry-note"
                    maxLength={2000}
                    rows={4}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Add private staff review notes..."
                  />
                </FormField>
              </div>

              <div style={{ marginTop: 16 }}>
                <Button>Save inquiry review</Button>
              </div>
            </fieldset>
          </form>

          <h3 style={{ fontSize: '0.94rem', color: 'var(--studio-navy)', margin: '24px 0 10px' }}>
            Review history
          </h3>
          <ol style={{ paddingLeft: 20, margin: 0, fontSize: '0.84rem' }}>
            {detail.history.map((h, i) => (
              <li key={i} style={{ marginBottom: 12 }}>
                <span style={{ color: 'var(--studio-text-subtle)' }}>{h.at}</span> ·{' '}
                <strong>{h.status}</strong> · editor {h.actorId}
                <p
                  className="preserve-lines"
                  style={{ margin: '4px 0 0', color: 'var(--studio-navy)' }}
                >
                  {h.note}
                </p>
              </li>
            ))}
          </ol>
        </article>
      )}
    </section>
  );
}
