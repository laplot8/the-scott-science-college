'use client';
import { clientFetch } from '@/lib/client-request';
import { useClientReady } from '@/components/ui/use-client-ready';

import { PrivacyLink } from './privacy-link';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from '@/lib/validation/runtime';
import { contactSchema, contactCategories, supportSchema } from '@/lib/validation';
import { Button } from '@/components/ui/button';
import {
  TextField,
  Textarea,
  Select,
  Checkbox,
  RequiredIndicator,
  RequiredNote,
} from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast-provider';
import type { Failure, Success } from '@/types/api';
const formSchema = contactSchema.extend({
  name: z
    .string()
    .trim()
    .min(1, 'Enter your full name.')
    .max(100, 'Name must be 100 characters or fewer.')
    .refine((v) => !/[<>\u0000-\u0008]/.test(v), 'Use plain text without HTML.'),
  email: z
    .string()
    .trim()
    .min(1, 'Enter your email address.')
    .email('Enter a valid email address.')
    .max(254)
    .transform((v) => v.toLowerCase()),
  message: z
    .string()
    .trim()
    .min(1, 'Enter your message.')
    .max(4000, 'Message must be 4,000 characters or fewer.')
    .refine((v) => !/[<>\u0000-\u0008]/.test(v), 'Use plain text without HTML.'),
  consent: z.literal(true, {
    error: 'Please confirm that your inquiry and contact details may be stored to respond.',
  }),
  category: z
    .enum([
      'general',
      'admissions',
      'programs',
      'visit',
      'other',
      'technical',
      'accessibility',
      'content',
    ])
    .default('general'),
  pageUrl: supportSchema.shape.pageUrl.optional(),
});
type Values = z.input<typeof formSchema>;
export function InquiryForm({
  kind = 'contact',
  initialSubject = '',
  initialCategory = 'general',
  localDelivery = true,
}: {
  kind?: 'contact' | 'support';
  initialSubject?: string;
  initialCategory?: 'general' | 'admissions' | 'programs' | 'visit' | 'other';
  localDelivery?: boolean;
}) {
  const notify = useToast();
  const ready = useClientReady();
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const flight = useRef(false),
    retry = useRef<{ payload: string; key: string } | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    setError,
  } = useForm<Values, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues:
      kind === 'support'
        ? { category: 'technical', pageUrl: '/' }
        : { category: initialCategory, subject: initialSubject },
  });
  return (
    <form
      method="post"
      action={`/api/${kind}`}
      className="inquiry-form"
      noValidate
      onSubmit={(event) => {
        void handleSubmit(
          async (data) => {
            if (flight.current) return;
            flight.current = true;
            setMessage('');
            setFailed(false);
            try {
              const common = {
                name: data.name,
                email: data.email,
                message: data.message,
                consent: data.consent,
                ...(data.phone ? { phone: data.phone } : {}),
              };
              const payload =
                kind === 'support'
                  ? supportSchema.parse({
                      ...common,
                      category: data.category,
                      pageUrl: data.pageUrl,
                    })
                  : contactSchema.parse({
                      ...common,
                      category: data.category,
                      ...(data.subject?.trim() ? { subject: data.subject } : {}),
                      website: data.website,
                    });
              const serialized = JSON.stringify(payload);
              if (retry.current?.payload !== serialized)
                retry.current = { payload: serialized, key: crypto.randomUUID() };
              const response = await clientFetch(`/api/${kind}`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Idempotency-Key': retry.current.key,
                },
                body: serialized,
                signal: AbortSignal.timeout(20000),
              });
              const result = (await response.json()) as
                | Success<{
                    reference: string;
                    notificationStatus: string;
                    acknowledgmentStatus?: string;
                  }>
                | Failure;
              if (!result.success) {
                setFailed(true);
                setMessage(result.error.message);
                for (const [field, issues] of Object.entries(result.error.fields ?? {}))
                  if (field in data) setError(field as keyof Values, { message: issues[0] });
                notify(result.error.message, 'error');
                return;
              }
              setMessage(
                `Saved. Reference: ${result.data.reference}. ${result.data.notificationStatus === 'sent' ? (localDelivery ? 'The local email notification was sent.' : 'The college inbox notification was accepted by the mail service.') : 'The inbox notification is queued; your inquiry is saved.'}${kind === 'contact' ? (result.data.acknowledgmentStatus === 'sent' ? (localDelivery ? ' Your acknowledgment was captured locally.' : ' Your acknowledgment was accepted by the mail service.') : ' Your acknowledgment is queued for retry.') : ''}`,
              );
              reset();
              retry.current = null;
              notify('Your message has been saved. Keep the reference below.', 'success');
            } catch {
              setFailed(true);
              setMessage(
                'Unable to reach the service. Your message remains in this form. Retry to check or save the same inquiry.',
              );
              notify('Unable to reach the service. Your message is still in the form.', 'error');
            } finally {
              flight.current = false;
            }
          },
          (invalidErrors) => {
            const firstError = Object.keys(invalidErrors)[0];
            if (firstError) {
              document.getElementById(firstError)?.focus();
            }
          },
        )(event);
      }}
    >
      <PrivacyLink />
      <noscript>
        <p className="notice">
          Enable JavaScript to send this form securely, or use the college contact details above.
        </p>
      </noscript>
      {Object.keys(errors).length > 0 && (
        <div className="validation-summary" role="alert">
          <p>
            <strong>Check these fields before sending:</strong>
          </p>
          <ul>
            {Object.entries(errors).map(([field, error]) => (
              <li key={field}>
                <a
                  href={`#${field}`}
                  onClick={(event) => {
                    event.preventDefault();
                    document.getElementById(field)?.focus();
                  }}
                >
                  {error?.message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <fieldset disabled={isSubmitting || !ready} className="inquiry-fields">
        <legend className="sr-only">
          {kind === 'support' ? 'Website feedback' : 'Contact inquiry'}
        </legend>
        <RequiredNote />
        <div className="inquiry-two">
          <div>
            <label htmlFor="name">
              Name <RequiredIndicator />
            </label>
            <TextField
              id="name"
              autoComplete="name"
              maxLength={100}
              {...register('name')}
              aria-required="true"
              aria-invalid={!!errors.name}
              aria-describedby="name-error"
            />
            <p id="name-error" className="error" role="alert">
              {errors.name?.message}
            </p>
          </div>
          <div>
            <label htmlFor="email">
              Email address <RequiredIndicator />
            </label>
            <TextField
              id="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              {...register('email')}
              aria-required="true"
              aria-invalid={!!errors.email}
              aria-describedby="email-error"
            />
            <p id="email-error" className="error" role="alert">
              {errors.email?.message}
            </p>
          </div>
        </div>
        {kind === 'contact' && (
          <>
            <div className="inquiry-two">
              <div>
                <label htmlFor="phone">Phone (optional)</label>
                <TextField
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  maxLength={25}
                  {...register('phone', { setValueAs: (v: string) => v.trim() || undefined })}
                  aria-invalid={!!errors.phone}
                  aria-describedby="phone-error"
                />
                <p id="phone-error" className="error" role="alert">
                  {errors.phone?.message}
                </p>
              </div>
              <div>
                <label htmlFor="category">
                  Inquiry category <RequiredIndicator />
                </label>
                <Select id="category" {...register('category')} aria-required="true">
                  {Object.entries(contactCategories).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <label htmlFor="subject">Subject (optional)</label>
            <TextField
              id="subject"
              maxLength={160}
              {...register('subject', { setValueAs: (v: string) => v.trim() || undefined })}
              aria-invalid={!!errors.subject}
              aria-describedby="subject-error"
            />
            <p id="subject-error" className="error" role="alert">
              {errors.subject?.message}
            </p>
            <div className="form-honeypot" aria-hidden="true">
              <label htmlFor="website">Leave this field empty</label>
              <input id="website" tabIndex={-1} autoComplete="off" {...register('website')} />
            </div>
          </>
        )}
        {kind === 'support' && (
          <>
            <label htmlFor="category">
              Issue category <RequiredIndicator />
            </label>
            <Select id="category" {...register('category')} aria-required="true">
              <option value="technical">Technical issue</option>
              <option value="accessibility">Accessibility</option>
              <option value="content">Content correction</option>
              <option value="other">Other</option>
            </Select>
            <label htmlFor="pageUrl">
              Page path <RequiredIndicator />
            </label>
            <TextField
              id="pageUrl"
              {...register('pageUrl')}
              aria-required="true"
              aria-invalid={!!errors.pageUrl}
              aria-describedby="path-help path-error"
            />
            <p id="path-help" className="field-hint">
              For example /academics. Include only the path, without personal details.
            </p>
            <p id="path-error" className="error" role="alert">
              {errors.pageUrl?.message}
            </p>
          </>
        )}
        <label htmlFor="message">
          Message <RequiredIndicator />
        </label>
        <Textarea
          id="message"
          rows={6}
          maxLength={4000}
          {...register('message')}
          aria-required="true"
          aria-invalid={!!errors.message}
          aria-describedby="message-hint message-error"
        />
        <p id="message-hint" className="field-hint">
          Share your question. Please leave out identity documents, marks and other sensitive
          records.
        </p>
        <p id="message-error" className="error" role="alert">
          {errors.message?.message}
        </p>
        <label htmlFor="consent" className="approval-check">
          <Checkbox
            id="consent"
            {...register('consent')}
            aria-required="true"
            aria-invalid={!!errors.consent}
            aria-describedby="consent-error"
          />{' '}
          I agree that my inquiry and contact details may be stored and used to respond.{' '}
          <RequiredIndicator />
        </label>
        <p id="consent-error" className="error" role="alert">
          {errors.consent?.message}
        </p>
        <Button type="submit" loading={isSubmitting}>
          {isSubmitting
            ? 'Saving…'
            : failed
              ? kind === 'support'
                ? 'Retry feedback'
                : 'Retry inquiry'
              : kind === 'support'
                ? 'Send feedback'
                : 'Send inquiry'}
        </Button>
      </fieldset>
      <p
        role={failed ? 'alert' : 'status'}
        aria-live="polite"
        className={failed ? 'error' : 'submission-receipt'}
      >
        {message}
      </p>
    </form>
  );
}
