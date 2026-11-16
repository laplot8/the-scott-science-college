'use client';
import { clientFetch } from '@/lib/client-request';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormField, TextField, Textarea, Select, RequiredNote } from '@/components/ui/primitives';
import { applicationStatuses } from '@/lib/admissions/contracts';
import type { admissionReview } from '@/services/admission-review';
import type { Success, Failure } from '@/types/api';
import { useEditorReady } from './use-editor-ready';
type Review = Awaited<ReturnType<typeof admissionReview>>;
export function AdmissionReview() {
  const ready = useEditorReady(),
    lock = useRef(false),
    [record, setRecord] = useState<Review | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [failed, setFailed] = useState(false);
  return (
    <section className="editor-workspace" aria-labelledby="application-review-title">
      <h2 id="application-review-title">Application status review</h2>
      <p>
        Authorized admissions administrators control applicant-visible statuses. This desk exposes
        no identity or academic record. Decisions require the college’s actual review process.
        Internal notes never appear in tracking.
      </p>
      <form
        method="post"
        aria-busy={!ready || busy}
        onSubmit={async (e) => {
          e.preventDefault();
          if (lock.current) return;
          lock.current = true;
          setBusy(true);
          setMessage('');
          setFailed(false);
          const data = new FormData(e.currentTarget),
            update = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'update';
          try {
            const response = await clientFetch('/api/editor/admissions/review', {
              method: update ? 'PATCH' : 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(
                update && record
                  ? {
                      reference: record.reference,
                      version: record.version,
                      status: data.get('status'),
                      internalNote: data.get('internalNote'),
                    }
                  : { reference: data.get('reference') },
              ),
            });
            const result = (await response.json()) as Success<Review> | Failure;
            if (!result.success) throw new Error(result.error.message);
            setRecord(result.data);
            setMessage(
              update
                ? 'Application status updated. The applicant can refresh their secure tracking view.'
                : 'Application loaded.',
            );
          } catch (e) {
            setFailed(true);
            setMessage(e instanceof Error ? e.message : 'Could not complete the request.');
          } finally {
            lock.current = false;
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={!ready || busy} className="inquiry-fields">
          <legend className="sr-only">Application status management</legend>
          <RequiredNote />
          <FormField id="review-reference" label="Application reference" required>
            <TextField
              id="review-reference"
              name="reference"
              maxLength={39}
              required
              aria-required="true"
            />
          </FormField>
          <Button type="submit" value="load" loading={busy}>
            Load application
          </Button>
          {record && (
            <div key={`${record.reference}:${record.version}`} className="academic-record">
              <p className="application-reference">{record.reference}</p>
              <p>{record.program}</p>
              <p>
                Received {new Date(record.receivedAt).toLocaleDateString('en-PK')} · Retention
                review due {new Date(record.retentionReviewAt).toLocaleDateString('en-PK')}
              </p>
              <FormField id="review-status" label="Applicant-visible status" required>
                <Select
                  id="review-status"
                  name="status"
                  defaultValue={record.status}
                  required
                  aria-required="true"
                >
                  {Object.entries(applicationStatuses).map(([key, title]) => (
                    <option key={key} value={key}>
                      {title}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField id="review-note" label="Internal audit note (private)">
                <Textarea id="review-note" name="internalNote" maxLength={1000} />
              </FormField>
              <Button type="submit" value="update">
                Save application status
              </Button>
            </div>
          )}
        </fieldset>
      </form>
      <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : ''}>
        {message}
      </p>
    </section>
  );
}
