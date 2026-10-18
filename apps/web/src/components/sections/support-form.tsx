'use client';
import { PrivacyLink } from './privacy-link';
import { useClientReady } from '@/components/ui/use-client-ready';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  TextField,
  Textarea,
  FormField,
  Checkbox,
  FileUpload,
  Select,
} from '@/components/ui/primitives';
import { Alert } from '@/components/ui/alert';
import { useToast } from '@/components/ui/toast-provider';
import { ticketCategories } from '@/lib/private-submissions/contracts';
import { privateFormRequest } from './private-form-request';
export function SupportForm({ local }: { local: boolean }) {
  const ready = useClientReady();
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [failed, setFailed] = useState(false),
    retry = useRef({ hash: '', key: '' }),
    flight = useRef(false),
    notify = useToast();
  return (
    <form
      method="post"
      action="/api/support"
      className="inquiry-form"
      onSubmit={async (event) => {
        event.preventDefault();
        if (flight.current) return;
        flight.current = true;
        setBusy(true);
        setMessage('');
        const form = new FormData(event.currentTarget);
        form.set('consent', form.get('consent') === 'on' ? 'true' : 'false');
        try {
          const result = await privateFormRequest('/api/support', form, retry);
          if (!result.success) {
            setFailed(true);
            setMessage(
              `${result.error.message} ${Object.values(result.error.fields ?? {})
                .flat()
                .join(' ')}`,
            );
            return;
          }
          setFailed(false);
          setMessage(
            `Saved. Reference: ${result.data.reference}. ${result.data.acknowledgmentStatus === 'sent' ? (local ? 'Your private follow-up link was captured in local Mailpit.' : 'Your acknowledgment and private follow-up link were accepted by the mail service.') : 'The acknowledgment is queued. Submit this unchanged form again to retry delivery.'} Keep your emailed link private; the reference alone cannot open your ticket.`,
          );
          notify('Your website ticket has been saved.', 'success');
        } catch {
          setFailed(true);
          setMessage(
            'The service could not be reached. Your entries remain here. Retry this form to check or save the same ticket.',
          );
        } finally {
          flight.current = false;
          setBusy(false);
        }
      }}
    >
      <PrivacyLink />
      <noscript>
        <p className="notice">Enable JavaScript to submit a private website report securely.</p>
      </noscript>
      <fieldset disabled={busy || !ready} className="inquiry-fields">
        <legend>Report a website problem</legend>
        <FormField id="ticket-category" label="Category">
          <Select id="ticket-category" name="category" required>
            {Object.entries(ticketCategories).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField id="ticket-subject" label="Short subject">
          <TextField id="ticket-subject" name="subject" required minLength={5} maxLength={160} />
        </FormField>
        <FormField
          id="ticket-message"
          label="What happened?"
          hint="Include the page path and steps, without passwords, identity documents or private academic or employment details. 20–4,000 characters."
        >
          <Textarea
            id="ticket-message"
            name="message"
            required
            minLength={20}
            maxLength={4000}
            rows={6}
            aria-describedby="ticket-message-hint"
          />
        </FormField>
        <FormField id="ticket-name" label="Name (optional)">
          <TextField id="ticket-name" name="name" maxLength={100} autoComplete="name" />
        </FormField>
        <FormField
          id="ticket-email"
          label="Email for private follow-up"
          hint="An email address is required to receive the secure link. Your name can be omitted."
        >
          <TextField
            id="ticket-email"
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            aria-describedby="ticket-email-hint"
          />
        </FormField>
        <FormField id="ticket-phone" label="Phone (optional)">
          <TextField id="ticket-phone" name="phone" type="tel" maxLength={25} autoComplete="tel" />
        </FormField>
        <FormField
          id="ticket-file"
          label="Screenshot (optional)"
          hint="PNG only, up to 3 MB and 8 million pixels. Crop out names, faces, passwords and other private information. Image metadata is stripped."
        >
          <FileUpload
            id="ticket-file"
            name="file"
            accept=".png,image/png"
            aria-describedby="ticket-file-hint"
          />
        </FormField>
        <div className="form-honeypot" aria-hidden="true">
          <label htmlFor="ticket-website">Website</label>
          <input id="ticket-website" name="website" tabIndex={-1} autoComplete="off" />
        </div>
        <label className="consent-line">
          <Checkbox name="consent" required /> I understand that this website report and contact
          information are stored privately for authorized support staff, and I agree to receive
          ticket emails. I have excluded sensitive student or employee complaint details.
        </label>
        {local && (
          <p className="notice">
            Local development: synthetic reports only. Email is captured in Mailpit; files receive
            structural checks. Hosted uploads require the production antivirus service.
          </p>
        )}
        <Button type="submit">{busy ? 'Saving report…' : 'Send report'}</Button>
      </fieldset>
      {message && (
        <Alert
          title={failed ? 'Report could not be submitted' : 'Ticket receipt'}
          tone={failed ? 'error' : 'success'}
        >
          <p>{message}</p>
        </Alert>
      )}
    </form>
  );
}
