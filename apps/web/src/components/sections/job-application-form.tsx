'use client';
import { PrivacyLink } from './privacy-link';
import { useClientReady } from '@/components/ui/use-client-ready';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextField, Textarea, FormField, Checkbox, FileUpload } from '@/components/ui/primitives';
import { Alert } from '@/components/ui/alert';
import { useToast } from '@/components/ui/toast-provider';
import { privateFormRequest } from './private-form-request';
export function JobApplicationForm({ slug, local }: { slug: string; local: boolean }) {
  const ready = useClientReady();
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [failed, setFailed] = useState(false);
  const retry = useRef({ hash: '', key: '' }),
    flight = useRef(false),
    notify = useToast();
  return (
    <form
      method="post"
      action="/api/careers/apply"
      className="inquiry-form"
      onSubmit={async (event) => {
        event.preventDefault();
        if (flight.current) return;
        flight.current = true;
        setBusy(true);
        setMessage('');
        const form = new FormData(event.currentTarget);
        form.set('slug', slug);
        form.set('consent', form.get('consent') === 'on' ? 'true' : 'false');
        try {
          const result = await privateFormRequest('/api/careers/apply', form, retry);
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
            `Saved. Reference: ${result.data.reference}. ${result.data.acknowledgmentStatus === 'sent' ? (local ? 'Your acknowledgment was captured in local Mailpit.' : 'Your acknowledgment was accepted by the mail service.') : 'Your acknowledgment is queued. You can submit this unchanged form again to retry delivery.'} This receipt is not an employment offer.`,
          );
          notify('Your application has been saved.', 'success');
        } catch {
          setFailed(true);
          setMessage(
            'The service could not be reached. Your entries remain here. Retry the same form to check or save this application.',
          );
        } finally {
          flight.current = false;
          setBusy(false);
        }
      }}
    >
      <PrivacyLink />
      <noscript>
        <p className="notice">
          Enable JavaScript to submit this confidential application securely.
        </p>
      </noscript>
      <fieldset disabled={busy || !ready} className="inquiry-fields">
        <legend>Apply for this role</legend>
        <FormField id="job-name" label="Full name">
          <TextField
            id="job-name"
            name="name"
            required
            minLength={2}
            maxLength={100}
            autoComplete="name"
          />
        </FormField>
        <FormField id="job-email" label="Email address">
          <TextField
            id="job-email"
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
          />
        </FormField>
        <FormField id="job-phone" label="Phone">
          <TextField
            id="job-phone"
            name="phone"
            type="tel"
            required
            maxLength={25}
            autoComplete="tel"
          />
        </FormField>
        <FormField
          id="job-summary"
          label="Relevant qualifications and experience"
          hint="Include only information relevant to this vacancy. 20–3,000 characters."
        >
          <Textarea
            id="job-summary"
            name="summary"
            required
            minLength={20}
            maxLength={3000}
            rows={5}
            aria-describedby="job-summary-hint"
          />
        </FormField>
        <FormField id="job-message" label="Message (optional)">
          <Textarea id="job-message" name="message" maxLength={2000} rows={3} />
        </FormField>
        <FormField
          id="job-file"
          label="Resume"
          hint="PDF or DOCX, up to 3 MB. Encrypted files, scripts, macros, external relationships and embedded attachments are refused."
        >
          <FileUpload
            id="job-file"
            name="file"
            required
            accept=".pdf,.docx"
            aria-describedby="job-file-hint"
          />
        </FormField>
        <div className="form-honeypot" aria-hidden="true">
          <label htmlFor="job-website">Website</label>
          <input id="job-website" name="website" tabIndex={-1} autoComplete="off" />
        </div>
        <label className="consent-line">
          <Checkbox name="consent" required /> I agree to private processing of this application and
          CV for recruitment. I have excluded identity documents, financial details and unrelated
          sensitive information.
        </label>
        <p>
          Only authorized recruitment reviewers can access your application. Receipt does not
          guarantee a response or appointment.
        </p>
        {local && (
          <p className="notice">
            Local development: synthetic applications only. Files receive structural checks; a
            production antivirus service is required before hosted intake.
          </p>
        )}
        <Button type="submit">{busy ? 'Saving application…' : 'Submit application'}</Button>
      </fieldset>
      {message && (
        <Alert
          title={failed ? 'Application could not be submitted' : 'Application receipt'}
          tone={failed ? 'error' : 'success'}
        >
          <p>{message}</p>
        </Alert>
      )}
    </form>
  );
}
