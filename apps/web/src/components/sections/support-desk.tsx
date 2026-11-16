'use client';
import { clientFetch } from '@/lib/client-request';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { TextField, Textarea, FormField, Select, RequiredNote } from '@/components/ui/primitives';
import { Alert } from '@/components/ui/alert';
import { useToast } from '@/components/ui/toast-provider';
import {
  ticketCategories,
  ticketTransitions,
  type TicketStatus,
  type StaffTicket,
} from '@/lib/private-submissions/contracts';
import { StudioStatusBadge } from '@/components/studio/studio-status-badge';
import { LifeBuoy, Download } from 'lucide-react';

type Reviewer = { id: string; name: string };
type Summary = { reference: string; subject: string; status: string };

function TicketEditor({
  ticket,
  reviewers,
  onSaved,
}: {
  ticket: StaffTicket;
  reviewers: Reviewer[];
  onSaved: (ticket: StaffTicket) => void;
}) {
  const [status, setStatus] = useState(ticket.status as TicketStatus);
  const [assignedTo, setAssignedTo] = useState(ticket.assignedTo ?? '');
  const [internalNote, setNote] = useState('');
  const [publicReply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const notify = useToast();

  return (
    <article className="card ticket-history studio-card" style={{ padding: 24, marginTop: 24 }}>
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
            {ticket.subject}
          </h2>
          <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--studio-text-subtle)' }}>
            {ticket.reference} ·{' '}
            {ticketCategories[ticket.category as keyof typeof ticketCategories] ?? ticket.category}
          </p>
        </div>
        <StudioStatusBadge state={ticket.status} />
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
        <dd style={{ margin: 0 }}>{ticket.name || 'Not supplied'}</dd>
        <dt style={{ fontWeight: 600, color: 'var(--studio-text-muted)' }}>Email</dt>
        <dd style={{ margin: 0 }}>{ticket.email}</dd>
        <dt style={{ fontWeight: 600, color: 'var(--studio-text-muted)' }}>Phone</dt>
        <dd style={{ margin: 0 }}>{ticket.phone || 'Not supplied'}</dd>
      </dl>

      <h3 style={{ fontSize: '0.94rem', color: 'var(--studio-navy)', margin: '16px 0 8px' }}>
        Visitor description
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
        {ticket.message}
      </p>

      {ticket.hasScreenshot && (
        <p style={{ marginTop: 12 }}>
          <a
            href={`/api/editor/support/screenshot?reference=${encodeURIComponent(ticket.reference)}`}
            target="_blank"
            rel="noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.85rem',
              color: 'var(--studio-blue)',
              textDecoration: 'underline',
              fontWeight: 500,
            }}
          >
            <Download size={14} />
            Download private screenshot
          </a>
        </p>
      )}

      <form
        method="post"
        className="inquiry-form"
        style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--studio-border)' }}
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError('');
          try {
            const response = await clientFetch('/api/editor/support', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                reference: ticket.reference,
                version: ticket.version,
                status,
                assignedTo: assignedTo || null,
                internalNote,
                publicReply,
              }),
            });
            const result = await response.json();
            if (!result.success) {
              setError(
                `${result.error.message} ${Object.values(result.error.fields ?? {})
                  .flat()
                  .join(' ')}`,
              );
              return;
            }
            onSaved(result.data.ticket);
            notify('Ticket update saved and audited.', 'success');
          } catch {
            setError(
              'The update result could not be confirmed. Reload this ticket before trying again. Your draft remains here.',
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
              marginBottom: 14,
            }}
          >
            Audited ticket update
          </legend>
          <RequiredNote />

          <div className="editor-columns">
            <FormField id="support-status" label="Ticket status" required>
              <Select
                id="support-status"
                value={status}
                required
                aria-required="true"
                onChange={(event) => setStatus(event.target.value as TicketStatus)}
              >
                {[ticket.status, ...ticketTransitions[ticket.status as TicketStatus]].map(
                  (value) => (
                    <option key={value} value={value}>
                      {value.replaceAll('_', ' ')}
                    </option>
                  ),
                )}
              </Select>
            </FormField>

            <FormField id="support-assignee" label="Assigned reviewer">
              <Select
                id="support-assignee"
                value={assignedTo}
                onChange={(event) => setAssignedTo(event.target.value)}
              >
                <option value="">Unassigned</option>
                {ticket.assignedTo && !reviewers.some((r) => r.id === ticket.assignedTo) && (
                  <option value={ticket.assignedTo}>
                    Former reviewer — choose an active reviewer
                  </option>
                )}
                {reviewers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <div style={{ marginTop: 14 }}>
            <FormField
              id="support-note"
              label="Internal note (staff only)"
              hint="Never included in visitor status, public replies or emails."
            >
              <Textarea
                id="support-note"
                value={internalNote}
                onChange={(event) => setNote(event.target.value)}
                maxLength={2000}
                rows={3}
                aria-describedby="support-note-hint"
                placeholder="Private team investigation notes..."
              />
            </FormField>
          </div>

          <div style={{ marginTop: 14 }}>
            <FormField
              id="support-reply"
              label="Public reply (visible to this visitor)"
              hint="The visitor can read this reply through their private emailed link. Do not include internal notes or unrelated personal information."
            >
              <Textarea
                id="support-reply"
                value={publicReply}
                onChange={(event) => setReply(event.target.value)}
                maxLength={3000}
                rows={4}
                aria-describedby="support-reply-hint"
                placeholder="Compose the response visible to the reporting visitor..."
              />
            </FormField>
          </div>

          <div style={{ marginTop: 16 }}>
            <Button type="submit">{busy ? 'Saving update…' : 'Save ticket update'}</Button>
          </div>
        </fieldset>

        {error && (
          <div style={{ marginTop: 16 }}>
            <Alert title="Update could not be saved" tone="error">
              <p>{error}</p>
            </Alert>
          </div>
        )}
      </form>

      <h3 style={{ fontSize: '0.94rem', color: 'var(--studio-navy)', margin: '24px 0 10px' }}>
        Audit history
      </h3>
      <ol style={{ paddingLeft: 20, margin: 0, fontSize: '0.84rem' }}>
        {ticket.events.map((event) => (
          <li key={event.id} style={{ marginBottom: 12 }}>
            <p style={{ margin: 0 }}>
              <strong>
                {event.type.replaceAll('_', ' ')}
                {event.status ? `: ${event.status.replaceAll('_', ' ')}` : ''}
              </strong>{' '}
              ·{' '}
              {new Intl.DateTimeFormat('en-PK', {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone: 'Asia/Karachi',
              }).format(new Date(event.at))}{' '}
              (Pakistan time)
            </p>
            <p style={{ margin: '2px 0 0', color: 'var(--studio-text-subtle)' }}>
              {event.actorId
                ? `By ${reviewers.find((r) => r.id === event.actorId)?.name ?? event.actorId}`
                : 'Visitor submission'}
              {event.type === 'assignment'
                ? ` · Assigned to ${reviewers.find((r) => r.id === event.assignedTo)?.name ?? event.assignedTo ?? 'Unassigned'}`
                : ''}
            </p>
            {event.body && (
              <p
                className="preserve-lines"
                style={{
                  margin: '4px 0 0',
                  color: 'var(--studio-navy)',
                  background: '#f8fafc',
                  padding: 8,
                  borderRadius: 6,
                }}
              >
                {event.body}
              </p>
            )}
          </li>
        ))}
      </ol>
    </article>
  );
}

export function SupportDesk() {
  const [rows, setRows] = useState<Summary[]>([]);
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);
  const [ticket, setTicket] = useState<StaffTicket | null>(null);
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    clientFetch('/api/editor/support')
      .then((res) => res.json())
      .then((result) => {
        if (!ignore && result.success) {
          setReviewers(result.data.reviewers);
          setRows(result.data.items);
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

  async function load(ref = '') {
    setBusy(true);
    setError('');
    try {
      const response = await clientFetch(
        `/api/editor/support?reference=${encodeURIComponent(ref)}`,
      );
      const result = await response.json();
      if (!result.success) {
        setError(result.error.message);
        return;
      }
      setReviewers(result.data.reviewers);
      if (ref) setTicket(result.data.ticket);
      else setRows(result.data.items);
    } catch {
      setError('Service unavailable. Retry loading tickets.');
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
            <LifeBuoy size={20} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--studio-navy)' }}>
              Website Support & Problem Reports
            </h2>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--studio-text-subtle)' }}>
              Track visitor issue reports, technical tickets, and staff responses.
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
          Confidential website support. Latest 50 tickets are shown; use a known ticket reference
          for older records. Internal notes are separate from visitor replies.
        </p>

        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div>
            <Button disabled={busy} onClick={() => void load()}>
              Load tickets
            </Button>
          </div>

          <form
            method="post"
            className="inquiry-form"
            onSubmit={(event) => {
              event.preventDefault();
              void load(reference);
            }}
            style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flex: '1 1 300px' }}
          >
            <div style={{ flex: 1 }}>
              <FormField id="ticket-reference" label="Ticket reference">
                <TextField
                  id="ticket-reference"
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                  maxLength={50}
                  required
                  placeholder="e.g. SC-..."
                />
              </FormField>
            </div>
            <Button type="submit" variant="outline" disabled={busy}>
              Load reference
            </Button>
          </form>
        </div>
      </div>

      {error && (
        <div style={{ marginBottom: 20 }}>
          <Alert title="Unable to load tickets" tone="error">
            <p>{error}</p>
          </Alert>
        </div>
      )}

      {rows.length > 0 && (
        <div className="studio-card" style={{ padding: 20, marginBottom: 24 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '1rem', color: 'var(--studio-navy)' }}>
            Recent Tickets ({rows.length})
          </h3>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {rows.map((row) => (
              <li
                key={row.reference}
                style={{
                  borderBottom: '1px solid var(--studio-border)',
                  padding: '8px 0',
                }}
              >
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => void load(row.reference)}
                  style={{
                    textAlign: 'left',
                    width: '100%',
                    justifyContent: 'flex-start',
                    fontSize: '0.88rem',
                    color:
                      ticket?.reference === row.reference
                        ? 'var(--studio-blue)'
                        : 'var(--studio-navy)',
                    fontWeight: ticket?.reference === row.reference ? 600 : 400,
                  }}
                >
                  {row.subject} · {row.status.replaceAll('_', ' ')} · {row.reference}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {ticket && (
        <div style={{ marginTop: 16 }}>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => void load(ticket.reference)}
          >
            Reload selected ticket
          </Button>
          <TicketEditor
            key={`${ticket.reference}-${ticket.version}`}
            ticket={ticket}
            reviewers={reviewers}
            onSaved={(saved) => {
              setTicket(saved);
              setRows((previous) =>
                previous.map((row) =>
                  row.reference === saved.reference ? { ...row, status: saved.status } : row,
                ),
              );
            }}
          />
        </div>
      )}
    </section>
  );
}
