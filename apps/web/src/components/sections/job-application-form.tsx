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
  RequiredIndicator,
  RequiredNote,
} from '@/components/ui/primitives';
import { Alert } from '@/components/ui/alert';
import { useToast } from '@/components/ui/toast-provider';
import { privateFormRequest } from './private-form-request';
export function JobApplicationForm({ slug, local }: { slug: string; local: boolean }) {
  const ready = useClientReady();
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [fieldErrors, setFieldErrors] = useState<Record<string, string>>({}),
    [failed, setFailed] = useState(false);
  const retry = useRef({ hash: '', key: '' }),
    flight = useRef(false),
    notify = useToast();
  return (
    <form
      method="post"
      action="/api/careers/apply"
      className="inquiry-form"
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();
        if (flight.current) return;
        setFieldErrors({});
        setMessage('');

        const form = new FormData(event.currentTarget);
        const name = String(form.get('name') ?? '').trim();
        const email = String(form.get('email') ?? '').trim();
        const phone = String(form.get('phone') ?? '').trim();
        const summary = String(form.get('summary') ?? '').trim();
        const file = form.get('file') as File | null;
        const consent = form.get('consent') === 'on';

        const errors: Record<string, string> = {};
        if (!name || name.length < 2) {
          errors.name = 'Please enter your full name (at least 2 characters).';
        }
        if (!email) {
          errors.email = 'Please enter your email address.';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          errors.email = 'Please enter a valid email address.';
        }
        const cleanPhone = phone.replace(/[\s()-]/g, '');
        if (!phone) {
          errors.phone = 'Please enter your phone number.';
        } else if (!/^(?:\+92|0092|0)(?:3\d{9}|[124-9]\d{8,9})$/.test(cleanPhone)) {
          errors.phone = 'Enter a Pakistan phone number, for example 0300 1234567.';
        }
        if (!summary || summary.length < 20) {
          errors.summary = 'Please provide your qualifications and experience (at least 20 characters).';
        }
        if (!file || file.size === 0) {
          errors.file = 'Please attach your resume (PDF or DOCX, up to 3 MB).';
        } else if (file.size > 3 * 1024 * 1024) {
          errors.file = 'Resume file size cannot exceed 3 MB.';
        } else if (!/\.(pdf|docx)$/i.test(file.name)) {
          errors.file = 'Resume must be a PDF or DOCX file.';
        }
        if (!consent) {
          errors.consent = 'You must confirm the privacy consent statement to apply.';
        }

        if (Object.keys(errors).length > 0) {
          setFieldErrors(errors);
          const firstKey = Object.keys(errors)[0];
          const targetId = firstKey === 'consent' ? 'job-consent' : `job-${firstKey}`;
          document.getElementById(targetId)?.focus();
          return;
        }

        flight.current = true;
        setBusy(true);
        form.set('slug', slug);
        form.set('consent', consent ? 'true' : 'false');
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
        <RequiredNote />
        <FormField id="job-name" label="Full name" required error={fieldErrors.name}>
          <TextField
            id="job-name"
            name="name"
            required
            aria-required="true"
            minLength={2}
            maxLength={100}
            autoComplete="name"
            aria-invalid={!!fieldErrors.name}
            aria-describedby={fieldErrors.name ? 'job-name-error' : undefined}
            onChange={() => {
              if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: '' }));
            }}
          />
        </FormField>
        <FormField id="job-email" label="Email address" required error={fieldErrors.email}>
          <TextField
            id="job-email"
            name="email"
            type="email"
            required
            aria-required="true"
            maxLength={254}
            autoComplete="email"
            aria-invalid={!!fieldErrors.email}
            aria-describedby={fieldErrors.email ? 'job-email-error' : undefined}
            onChange={() => {
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
            }}
          />
        </FormField>
        <FormField id="job-phone" label="Phone" required error={fieldErrors.phone}>
          <TextField
            id="job-phone"
            name="phone"
            type="tel"
            required
            aria-required="true"
            maxLength={25}
            autoComplete="tel"
            aria-invalid={!!fieldErrors.phone}
            aria-describedby={fieldErrors.phone ? 'job-phone-error' : undefined}
            onChange={() => {
              if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: '' }));
            }}
          />
        </FormField>
        <FormField
          id="job-summary"
          label="Relevant qualifications and experience"
          required
          error={fieldErrors.summary}
          hint="Include only information relevant to this vacancy. 20–3,000 characters."
        >
          <Textarea
            id="job-summary"
            name="summary"
            required
            aria-required="true"
            minLength={20}
            maxLength={3000}
            rows={5}
            aria-invalid={!!fieldErrors.summary}
            aria-describedby={
              fieldErrors.summary
                ? 'job-summary-error'
                : 'job-summary-hint'
            }
            onChange={() => {
              if (fieldErrors.summary) setFieldErrors((prev) => ({ ...prev, summary: '' }));
            }}
          />
        </FormField>
        <FormField id="job-message" label="Message (optional)">
          <Textarea id="job-message" name="message" maxLength={2000} rows={3} />
        </FormField>
        <FormField
          id="job-file"
          label="Resume"
          required
          error={fieldErrors.file}
          hint="PDF or DOCX, up to 3 MB. Encrypted files, scripts, macros, external relationships and embedded attachments are refused."
        >
          <FileUpload
            id="job-file"
            name="file"
            required
            aria-required="true"
            accept=".pdf,.docx"
            aria-invalid={!!fieldErrors.file}
            aria-describedby={
              fieldErrors.file
                ? 'job-file-error'
                : 'job-file-hint'
            }
            onChange={() => {
              if (fieldErrors.file) setFieldErrors((prev) => ({ ...prev, file: '' }));
            }}
          />
        </FormField>
        <div className="form-honeypot" aria-hidden="true">
          <label htmlFor="job-website">Website</label>
          <input id="job-website" name="website" tabIndex={-1} autoComplete="off" />
        </div>
        <label className="consent-line" htmlFor="job-consent">
          <Checkbox
            id="job-consent"
            name="consent"
            required
            aria-required="true"
            aria-invalid={!!fieldErrors.consent}
            onChange={() => {
              if (fieldErrors.consent) setFieldErrors((prev) => ({ ...prev, consent: '' }));
            }}
          />{' '}
          I agree to private processing of this application and CV for recruitment. I have excluded
          identity documents, financial details and unrelated sensitive information.{' '}
          <RequiredIndicator />
        </label>
        {fieldErrors.consent && (
          <p id="job-consent-error" role="alert" className="field-error">
            {fieldErrors.consent}
          </p>
        )}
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
