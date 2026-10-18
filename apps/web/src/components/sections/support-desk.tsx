'use client';
import { clientFetch } from '@/lib/client-request';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextField, Textarea, FormField, Select } from '@/components/ui/primitives';
import { Alert } from '@/components/ui/alert';
import { useToast } from '@/components/ui/toast-provider';
import {
  ticketCategories,
  ticketTransitions,
  type TicketStatus,
  type StaffTicket,
} from '@/lib/private-submissions/contracts';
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
  const [status, setStatus] = useState(ticket.status as TicketStatus),
    [assignedTo, setAssignedTo] = useState(ticket.assignedTo ?? ''),
    [internalNote, setNote] = useState(''),
    [publicReply, setReply] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    notify = useToast();
  return (
    <article className="card ticket-history">
      <h2>{ticket.subject}</h2>
      <p>
        {ticket.reference} ·{' '}
        {ticketCategories[ticket.category as keyof typeof ticketCategories] ?? ticket.category}
      </p>
      <dl>
        <dt>Name</dt>
        <dd>{ticket.name || 'Not supplied'}</dd>
        <dt>Email</dt>
        <dd>{ticket.email}</dd>
        <dt>Phone</dt>
        <dd>{ticket.phone || 'Not supplied'}</dd>
      </dl>
      <h3>Visitor description</h3>
      <p className="preserve-lines">{ticket.message}</p>
      {ticket.hasScreenshot && (
        <p>
          <a
            href={`/api/editor/support/screenshot?reference=${encodeURIComponent(ticket.reference)}`}
          >
            Download private screenshot
          </a>
        </p>
      )}
      <form
        method="post"
        className="inquiry-form"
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
        <fieldset disabled={busy} className="inquiry-fields">
          <legend>Audited ticket update</legend>
          <FormField id="support-status" label="Ticket status">
            <Select
              id="support-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as TicketStatus)}
            >
              {[ticket.status, ...ticketTransitions[ticket.status as TicketStatus]].map((value) => (
                <option key={value} value={value}>
                  {value.replaceAll('_', ' ')}
                </option>
              ))}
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
              rows={4}
              aria-describedby="support-note-hint"
            />
          </FormField>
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
            />
          </FormField>
          <Button type="submit">{busy ? 'Saving update…' : 'Save ticket update'}</Button>
        </fieldset>
        {error && (
          <Alert title="Update could not be saved" tone="error">
            <p>{error}</p>
          </Alert>
        )}
      </form>
      <h3>Audit history</h3>
      <ol>
        {ticket.events.map((event) => (
          <li key={event.id}>
            <p>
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
            <p>
              {event.actorId
                ? `By ${reviewers.find((r) => r.id === event.actorId)?.name ?? event.actorId}`
                : 'Visitor submission'}
              {event.type === 'assignment'
                ? ` · Assigned to ${reviewers.find((r) => r.id === event.assignedTo)?.name ?? event.assignedTo ?? 'Unassigned'}`
                : ''}
            </p>
            {event.body && <p className="preserve-lines">{event.body}</p>}
          </li>
        ))}
      </ol>
    </article>
  );
}
export function SupportDesk() {
  const [rows, setRows] = useState<Summary[]>([]),
    [reviewers, setReviewers] = useState<Reviewer[]>([]),
    [ticket, setTicket] = useState<StaffTicket | null>(null),
    [reference, setReference] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function load(reference = '') {
    setBusy(true);
    setError('');
    try {
      const response = await clientFetch(
          `/api/editor/support?reference=${encodeURIComponent(reference)}`,
        ),
        result = await response.json();
      if (!result.success) {
        setError(result.error.message);
        return;
      }
      setReviewers(result.data.reviewers);
      if (reference) setTicket(result.data.ticket);
      else setRows(result.data.items);
    } catch {
      setError('Service unavailable. Retry loading tickets.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="private-desk">
      <p>
        Confidential website support. Latest 50 tickets are shown; use a known ticket reference for
        older records. Internal notes are separate from visitor replies.
      </p>
      <Button disabled={busy} onClick={() => void load()}>
        Load tickets
      </Button>
      <form
        method="post"
        className="inquiry-form"
        onSubmit={(event) => {
          event.preventDefault();
          void load(reference);
        }}
      >
        <FormField id="ticket-reference" label="Ticket reference">
          <TextField
            id="ticket-reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            maxLength={50}
            required
          />
        </FormField>
        <Button type="submit" variant="outline" disabled={busy}>
          Load reference
        </Button>
      </form>
      {error && (
        <Alert title="Unable to load tickets" tone="error">
          <p>{error}</p>
        </Alert>
      )}
      <ul>
        {rows.map((row) => (
          <li key={row.reference}>
            <Button variant="outline" disabled={busy} onClick={() => void load(row.reference)}>
              {row.subject} · {row.status.replaceAll('_', ' ')} · {row.reference}
            </Button>
          </li>
        ))}
      </ul>
      {ticket && (
        <>
          <Button variant="outline" disabled={busy} onClick={() => void load(ticket.reference)}>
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
        </>
      )}
    </section>
  );
}
