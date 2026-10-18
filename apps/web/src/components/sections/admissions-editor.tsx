'use client';
import { clientFetch } from '@/lib/client-request';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  FormField,
  TextField,
  Textarea,
  Select,
  Checkbox,
  Badge,
} from '@/components/ui/primitives';
import { admissionsContentSchema, admissionsLabels } from '@/lib/content/admissions';
import { karachiInput } from '@/lib/content/news';
import type { EditorAdmissions } from '@/services/admissions-editor';
import type { Success, Failure } from '@/types/api';
import { VerifiedFaqFields, readFaqFields } from './verified-faq-fields';
import { useEditorReady } from './use-editor-ready';
export function AdmissionsEditor({
  initial,
  role,
  images,
}: {
  initial: EditorAdmissions;
  role: string;
  images: { id: string; alt: string }[];
}) {
  const ready = useEditorReady();
  const router = useRouter(),
    [record, setRecord] = useState(initial),
    [busy, setBusy] = useState(false),
    [confirmed, setConfirmed] = useState(false),
    [status, setStatus] = useState(''),
    [failed, setFailed] = useState(false);
  const initialContent = initial.content;
  return (
    <div className="editor-workspace">
      <Badge>{record.approved ? 'Publication approved' : 'Private / unverified'}</Badge>
      <p>
        Only management-confirmed content belongs here. Any draft save or withdrawal immediately
        removes all admissions claims. Verification expires automatically. Online intake also
        requires the explicit application policy approval below and an open approved program.
      </p>
      <form
        method="post"
        className="editor-form"
        aria-busy={!ready || busy}
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget),
            action =
              ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value ??
              'save-draft';
          setBusy(true);
          setFailed(false);
          setStatus('');
          try {
            const values = Object.fromEntries(
              [
                'introduction',
                'statusNote',
                'eligibilityNote',
                'afterApplying',
                'responseNote',
                'guardianNote',
                'scholarshipNote',
                'imageCaption',
              ].map((key) => [key, String(form.get(key) ?? '')]),
            );
            const descriptions = form.getAll('stepDescription');
            const content = admissionsContentSchema.parse({
              ...values,
              applicationPolicy: {
                enabled: form.get('applicationEnabled') === 'on',
                revision: String(form.get('policyRevision') ?? ''),
                privacyNotice: String(form.get('privacyNotice') ?? ''),
                guardianConsent: String(form.get('guardianConsent') ?? ''),
                retentionDays: Number(form.get('retentionDays')),
              },
              status: form.get('status'),
              ...Object.fromEntries(
                ['verifiedUntil', 'opensAt', 'closesAt'].map((key) => [
                  key,
                  form.get(key) ? `${form.get(key)}:00+05:00` : null,
                ]),
              ),
              documents: String(form.get('documents') ?? '')
                .split('\n')
                .map((v) => v.trim())
                .filter(Boolean),
              sourceReferences: String(form.get('sourceReferences') ?? '')
                .split('\n')
                .map((v) => v.trim())
                .filter(Boolean),
              steps: form
                .getAll('stepTitle')
                .map((value, index) => ({
                  title: String(value).trim(),
                  description: String(descriptions[index] ?? '').trim(),
                }))
                .filter((v) => v.title || v.description),
              faqs: readFaqFields(form),
              assetId: form.get('assetId') || null,
            });
            const response = await clientFetch('/api/editor/admissions', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                content,
                action,
                version: record.version,
                confirmAccuracy: confirmed,
              }),
            });
            const result = (await response.json()) as Success<EditorAdmissions> | Failure;
            if (!result.success) throw new Error(result.error.message);
            setRecord(result.data);
            setConfirmed(false);
            setStatus(
              action === 'publish'
                ? 'Admissions publication approved until the verification expiry.'
                : 'Admissions content is private. Public intake is unconfirmed.',
            );
            router.refresh();
          } catch (error) {
            setFailed(true);
            setStatus(
              error instanceof Error
                ? error.message
                : 'Could not save. Your changes remain in the form.',
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy || !ready} className="inquiry-fields">
          <legend className="sr-only">Admissions content and approval</legend>
          <FormField id="admissions-status" label="Management-confirmed intake status">
            <Select id="admissions-status" name="status" defaultValue={initialContent.status}>
              {Object.entries(admissionsLabels).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </Select>
          </FormField>
          {(
            [
              ['verifiedUntil', 'Verification expires (required for publication)'],
              ['opensAt', 'Confirmed opening date (optional)'],
              ['closesAt', 'Confirmed closing date (optional)'],
            ] as const
          ).map(([key, label]) => (
            <FormField
              key={key}
              id={`admissions-${key}`}
              label={label}
              hint="Pakistan time (UTC+05:00)."
            >
              <TextField
                id={`admissions-${key}`}
                name={key}
                type="datetime-local"
                defaultValue={karachiInput(initialContent[key])}
                aria-describedby={`admissions-${key}-hint`}
              />
            </FormField>
          ))}
          {(
            [
              ['introduction', 'Verified college introduction', 1000],
              ['statusNote', 'Verified intake note', 700],
              ['eligibilityNote', 'Verified general eligibility', 1500],
              ['afterApplying', 'Confirmed process after applying', 1500],
              ['responseNote', 'Confirmed response channels / timing', 700],
              ['guardianNote', 'Confirmed guardian / consent policy', 700],
              ['scholarshipNote', 'Official scholarship information (optional)', 1000],
            ] as const
          ).map(([key, label, max]) => (
            <FormField key={key} id={`admissions-${key}`} label={label}>
              <Textarea
                id={`admissions-${key}`}
                name={key}
                maxLength={max}
                rows={3}
                defaultValue={initialContent[key]}
              />
            </FormField>
          ))}
          <fieldset>
            <legend>Confirmed admissions process</legend>
            <p>Leave both fields blank to omit a step.</p>
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index}>
                <FormField id={`step-title-${index}`} label={`Step ${index + 1} title`}>
                  <TextField
                    id={`step-title-${index}`}
                    name="stepTitle"
                    maxLength={100}
                    defaultValue={initialContent.steps[index]?.title}
                  />
                </FormField>
                <FormField id={`step-description-${index}`} label={`Step ${index + 1} description`}>
                  <Textarea
                    id={`step-description-${index}`}
                    name="stepDescription"
                    maxLength={600}
                    defaultValue={initialContent.steps[index]?.description}
                  />
                </FormField>
              </div>
            ))}
          </fieldset>
          <FormField
            id="admissions-documents"
            label="Confirmed document checklist"
            hint="One requirement per line. Never require sensitive identity records without an approved necessity and policy."
          >
            <Textarea
              id="admissions-documents"
              name="documents"
              rows={5}
              defaultValue={initialContent.documents.join('\n')}
              aria-describedby="admissions-documents-hint"
            />
          </FormField>
          <VerifiedFaqFields initial={initialContent.faqs} />
          <fieldset className="academic-record">
            <legend>Online application policy</legend>
            <p>
              Enabling collection requires management approval of necessity, privacy, guardian
              consent and retention. This accepts only contact details, guardian contact and
              previous academic records. Sensitive identity fields and attachments remain disabled.
              Change the notice revision whenever policy text changes. Approval of this setting is
              not approval of any applicant.
            </p>
            <label className="approval-check">
              <Checkbox
                name="applicationEnabled"
                defaultChecked={initialContent.applicationPolicy.enabled}
              />{' '}
              Enable minimal online applications after management policy approval
            </label>
            <FormField id="policy-revision" label="Application notice revision">
              <TextField
                id="policy-revision"
                name="policyRevision"
                maxLength={80}
                defaultValue={initialContent.applicationPolicy.revision}
              />
            </FormField>
            <FormField
              id="policy-privacy"
              label="Management-approved application privacy notice"
              hint="Explain purpose, collected fields, authorized access, storage, retention/disposal and how applicants can exercise privacy rights. Do not paste an unapproved template."
            >
              <Textarea
                id="policy-privacy"
                name="privacyNotice"
                rows={7}
                maxLength={4000}
                defaultValue={initialContent.applicationPolicy.privacyNotice}
                aria-describedby="policy-privacy-hint"
              />
            </FormField>
            <FormField
              id="policy-guardian"
              label="Approved guardian permission / consent statement"
            >
              <Textarea
                id="policy-guardian"
                name="guardianConsent"
                rows={4}
                maxLength={1000}
                defaultValue={initialContent.applicationPolicy.guardianConsent}
              />
            </FormField>
            <FormField
              id="policy-retention"
              label="Approved retention review period (days)"
              hint="Flags a record for authorized review; this does not silently delete applications. Operational disposal and backups must follow the approved policy."
            >
              <TextField
                id="policy-retention"
                name="retentionDays"
                type="number"
                min={1}
                max={3650}
                defaultValue={initialContent.applicationPolicy.retentionDays}
                aria-describedby="policy-retention-hint"
              />
            </FormField>
          </fieldset>
          <FormField id="admissions-image" label="Approved admissions photograph">
            <Select
              id="admissions-image"
              name="assetId"
              defaultValue={initialContent.assetId ?? ''}
            >
              <option value="">No approved photograph</option>
              {images.map((v) => (
                <option value={v.id} key={v.id}>
                  {v.alt}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField id="admissions-caption" label="Verified photograph caption">
            <TextField
              id="admissions-caption"
              name="imageCaption"
              maxLength={300}
              defaultValue={initialContent.imageCaption}
            />
          </FormField>
          <FormField
            id="admissions-source"
            label="Management approval / source references"
            hint="One internal reference per line; never sent to public pages."
          >
            <Textarea
              id="admissions-source"
              name="sourceReferences"
              rows={3}
              defaultValue={initialContent.sourceReferences.join('\n')}
              aria-describedby="admissions-source-hint"
            />
          </FormField>
          {role === 'Admin' && (
            <label className="approval-check">
              <Checkbox
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              />{' '}
              I have verified all admissions claims, requirements, dates, policies and image
              permissions with management.
            </label>
          )}
          <div className="editor-actions">
            <Button type="submit" value="save-draft" loading={busy}>
              Save admissions draft
            </Button>
            {role === 'Admin' && (
              <Button type="submit" value="publish" disabled={!confirmed}>
                Approve admissions publication
              </Button>
            )}
            <Button type="submit" value="withdraw" variant="outline">
              Withdraw admissions content
            </Button>
          </div>
        </fieldset>
      </form>
      <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : ''}>
        {status}
      </p>
    </div>
  );
}
