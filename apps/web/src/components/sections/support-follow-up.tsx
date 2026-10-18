'use client';
import { clientFetch } from '@/lib/client-request';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import type { PublicTicket } from '@/lib/private-submissions/contracts';
export function SupportFollowUp() {
  const [ticket, setTicket] = useState<PublicTicket | null>(null),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    token = useRef(''),
    flight = useRef(false),
    initialized = useRef(false);
  async function load() {
    if (flight.current) return;
    flight.current = true;
    setTicket(null);
    setBusy(true);
    setMessage('');
    try {
      if (token.current) {
        const response = await clientFetch('/api/support/access', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: token.current }),
        });
        const result = await response.json();
        if (!result.success) {
          setTicket(null);
          setMessage(result.error.message);
          return;
        }
        token.current = '';
      }
      const response = await clientFetch('/api/support/status', { cache: 'no-store' }),
        result = await response.json();
      if (!result.success) {
        setTicket(null);
        setMessage(result.error.message);
        return;
      }
      setTicket(result.data);
    } catch {
      setMessage('The service is temporarily unavailable. Retry to load your ticket.');
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      token.current = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '';
      if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
      void load();
    }
    const hide = () => setTicket(null);
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) void load();
    };
    const visible = () => {
      if (!document.hidden) void load();
    };
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', restore);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', restore);
      document.removeEventListener('visibilitychange', visible);
    };
  }, []);
  return (
    <section aria-busy={busy}>
      <p>
        Only the status and replies for the ticket linked in your email are shown. Links expire
        after 14 days; browser access lasts up to one hour.
      </p>
      <Button loading={busy} onClick={() => void load()}>
        {busy ? 'Loading ticket…' : 'Refresh ticket'}
      </Button>
      {message && (
        <Alert title="Follow-up unavailable" tone="error">
          <p>{message}</p>
        </Alert>
      )}
      {ticket && (
        <article className="card ticket-history">
          <h2>{ticket.subject}</h2>
          <p>{ticket.reference}</p>
          <p>
            <strong>Status:</strong> {ticket.status.replaceAll('_', ' ')}
          </p>
          <ol>
            {ticket.events.map((event) => (
              <li key={event.id}>
                <p>
                  <strong>
                    {event.type === 'public_reply'
                      ? 'Support reply'
                      : `Status: ${event.status?.replaceAll('_', ' ')}`}
                  </strong>
                </p>
                <time dateTime={event.at}>
                  {new Intl.DateTimeFormat('en-PK', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                    timeZone: 'Asia/Karachi',
                  }).format(new Date(event.at))}{' '}
                  (Pakistan time)
                </time>
                {event.body && <p className="preserve-lines">{event.body}</p>}
              </li>
            ))}
          </ol>
        </article>
      )}
    </section>
  );
}
