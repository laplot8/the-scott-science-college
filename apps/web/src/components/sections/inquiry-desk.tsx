'use client';
import { clientFetch } from '@/lib/client-request';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormField, TextField, Textarea, Select } from '@/components/ui/primitives';
import { Alert } from '@/components/ui/alert';
import { useToast } from '@/components/ui/toast-provider';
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
  const [items, setItems] = useState<Summary[]>([]),
    [detail, setDetail] = useState<Detail | null>(null),
    [status, setStatus] = useState(''),
    [reviewStatus, setReviewStatus] = useState('received'),
    [note, setNote] = useState(''),
    [page, setPage] = useState(1),
    [total, setTotal] = useState(0),
    [reference, setReference] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [loaded, setLoaded] = useState(false),
    notify = useToast();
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
    <section className="private-desk">
      <p>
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
      >
        <FormField id="inquiry-status" label="Filter inquiry status">
          <Select id="inquiry-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            {['', 'received', 'in-review', 'closed'].map((v) => (
              <option key={v} value={v}>
                {v || 'All statuses'}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField id="inquiry-ref" label="Known inquiry reference (optional)">
          <TextField
            id="inquiry-ref"
            value={reference}
            maxLength={50}
            onChange={(e) => setReference(e.target.value)}
          />
        </FormField>
        <Button disabled={busy}>Load inquiries</Button>
      </form>
      {loaded && !items.length && <p>No matching inquiries.</p>}
      <ul>
        {items.map((row) => (
          <li key={row.reference}>
            <Button variant="text" disabled={busy} onClick={() => void load(row.reference)}>
              {row.subject || 'Website inquiry'} · {row.status} · {row.reference}
            </Button>
          </li>
        ))}
      </ul>
      {page > 1 && (
        <Button disabled={busy} onClick={() => void load('', page - 1)}>
          Previous inquiries
        </Button>
      )}
      {page * 20 < total && (
        <Button disabled={busy} onClick={() => void load('', page + 1)}>
          Next inquiries
        </Button>
      )}
      {error && (
        <Alert title="Inquiry request failed" tone="error">
          <p>{error}</p>
        </Alert>
      )}
      {detail && (
        <article className="card">
          <h2>{detail.subject || 'Website inquiry'}</h2>
          <p>{detail.reference}</p>
          <dl>
            <dt>Name</dt>
            <dd>{detail.name}</dd>
            <dt>Email</dt>
            <dd>{detail.email}</dd>
            <dt>Phone</dt>
            <dd>{detail.phone || 'Not supplied'}</dd>
          </dl>
          <p className="preserve-lines">{detail.message}</p>
          <form
            method="post"
            className="inquiry-form"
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
            <fieldset className="inquiry-fields" disabled={busy}>
              <legend>Internal review</legend>
              <FormField id="review-inquiry-status" label="Review status">
                <Select
                  id="review-inquiry-status"
                  value={reviewStatus}
                  onChange={(e) => setReviewStatus(e.target.value)}
                >
                  {['received', 'in-review', 'closed'].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField id="inquiry-note" label="Internal inquiry note">
                <Textarea
                  id="inquiry-note"
                  maxLength={2000}
                  rows={4}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </FormField>
              <Button>Save inquiry review</Button>
            </fieldset>
          </form>
          <h3>Review history</h3>
          <ol>
            {detail.history.map((h, i) => (
              <li key={i}>
                {h.at} · {h.status} · editor {h.actorId}
                <p className="preserve-lines">{h.note}</p>
              </li>
            ))}
          </ol>
        </article>
      )}
    </section>
  );
}
