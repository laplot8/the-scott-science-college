'use client';
import { clientFetch } from '@/lib/client-request';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Badge,
  FormField,
  TextField,
  Textarea,
  Select,
  Checkbox,
  RequiredIndicator,
  RequiredNote,
} from '@/components/ui/primitives';
import {
  directorySchemas,
  leadershipGroups,
  vacancyCategories,
  employmentTypes,
  type DirectoryKind,
} from '@/lib/content/directory';
import { karachiInput } from '@/lib/content/news';
import type { EditorDirectory } from '@/services/directory-editor';
import type { Success, Failure } from '@/types/api';
import { useEditorReady } from './use-editor-ready';
export function DirectoryEditor({
  kind,
  initial,
  role,
  images,
}: {
  kind: DirectoryKind;
  initial?: EditorDirectory;
  role: string;
  images: { id: string; alt: string }[];
}) {
  const ready = useEditorReady(),
    lock = useRef(false),
    [record, setRecord] = useState(initial),
    [busy, setBusy] = useState(false),
    [confirmed, setConfirmed] = useState(false),
    [status, setStatus] = useState(''),
    [failed, setFailed] = useState(false);
  const fields: Record<string, unknown> = initial?.content ?? {},
    faculty = kind === 'faculty';
  const lines = (value: FormDataEntryValue | null) =>
    String(value ?? '')
      .split('\n')
      .map((v) => v.trim())
      .filter(Boolean);
  const date = (value: FormDataEntryValue | null) => (value ? `${value}:00+05:00` : null);
  const text = (name: string, label: string, max: number, multiline = false, required = false) => (
    <FormField key={name} id={`${kind}-${name}`} label={label} required={required}>
      {multiline ? (
        <Textarea
          id={`${kind}-${name}`}
          name={name}
          rows={4}
          maxLength={max}
          required={required}
          aria-required={required}
          defaultValue={
            Array.isArray(fields[name]) ? fields[name].join('\n') : String(fields[name] ?? '')
          }
        />
      ) : (
        <TextField
          id={`${kind}-${name}`}
          name={name}
          maxLength={max}
          required={required}
          aria-required={required}
          defaultValue={String(fields[name] ?? '')}
        />
      )}
    </FormField>
  );
  const dateField = (name: string, label: string) => (
    <FormField id={`${kind}-${name}`} label={label} hint="Pakistan time (UTC+05:00).">
      <TextField
        id={`${kind}-${name}`}
        name={name}
        type="datetime-local"
        defaultValue={karachiInput(typeof fields[name] === 'string' ? fields[name] : null)}
        aria-describedby={`${kind}-${name}-hint`}
      />
    </FormField>
  );
  return (
    <div className="editor-workspace">
      <Badge>{record?.state ?? 'New draft'}</Badge>
      <p>
        {faculty
          ? 'Verify names, current appointments, subjects, qualifications and public-profile consent with management. Unverified portraits and private email are never published.'
          : 'Publish only genuine authorized vacancies. Confirm location, employment and deadlines. This desk does not receive CVs or job applications.'}{' '}
        Any ordinary edit withdraws publication until an Admin approves it again.
      </p>
      <form
        method="post"
        className="editor-form"
        aria-busy={!ready || busy}
        noValidate
        onSubmit={async (event) => {
          event.preventDefault();
          if (lock.current) return;
          lock.current = true;
          setBusy(true);
          setFailed(false);
          setStatus('');
          const form = new FormData(event.currentTarget),
            action =
              (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? 'save-draft';
          try {
            const common = {
              ...Object.fromEntries(
                ['title', 'slug', 'sourceReference', 'seoTitle', 'seoDescription'].map((key) => [
                  key,
                  String(form.get(key) ?? ''),
                ]),
              ),
              developmentOnly: form.has('developmentOnly'),
              publishedAt: date(form.get('publishedAt')),
            };
            const content =
              action === 'archive' && record
                ? null
                : directorySchemas[kind].parse(
                    faculty
                      ? {
                          ...common,
                          ...Object.fromEntries(
                            ['position', 'department', 'specialty', 'biography'].map((key) => [
                              key,
                              String(form.get(key) ?? ''),
                            ]),
                          ),
                          qualifications: lines(form.get('qualifications')),
                          leadershipGroup: form.get('leadershipGroup') || null,
                          currentAppointmentVerified: form.has('currentAppointmentVerified'),
                          consentApproved: form.has('consentApproved'),
                          portraitApprovalConfirmed: form.has('portraitApprovalConfirmed'),
                          homeIntroduction: form.has('homeIntroduction'),
                          verifiedUntil: date(form.get('verifiedUntil')),
                          appointmentYear: form.get('appointmentYear')
                            ? Number(form.get('appointmentYear'))
                            : null,
                          assetId: form.get('assetId') || null,
                        }
                      : {
                          ...common,
                          ...Object.fromEntries(
                            ['summary', 'description', 'location', 'applicationGuidance'].map(
                              (key) => [key, String(form.get(key) ?? '')],
                            ),
                          ),
                          category: form.get('category') || null,
                          employmentType: form.get('employmentType') || null,
                          recruitmentStatus: form.get('recruitmentStatus'),
                          requirements: lines(form.get('requirements')),
                          closesAt: date(form.get('closesAt')),
                        },
                  );
            const response = await clientFetch(
              `/api/editor/directory/${kind}${record ? `/${record.id}` : ''}`,
              {
                method: record ? (action === 'archive' ? 'DELETE' : 'PATCH') : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(
                  record
                    ? action === 'archive'
                      ? { version: record.version }
                      : { version: record.version, action, confirmAccuracy: confirmed, content }
                    : content,
                ),
              },
            );
            const result = (await response.json()) as Success<EditorDirectory> | Failure;
            if (!result.success) throw new Error(result.error.message);
            setRecord(result.data);
            setConfirmed(false);
            setStatus(
              action === 'publish'
                ? !faculty && form.get('recruitmentStatus') === 'closed'
                  ? 'Publication approved. Recruitment is closed; this vacancy is not active.'
                  : 'Publication approved.'
                : action === 'archive'
                  ? 'Record archived; retained privately.'
                  : action === 'send-review'
                    ? 'Sent for review; remains private.'
                    : action === 'withdraw'
                      ? 'Record unpublished; retained privately.'
                      : 'Draft saved; public publication withdrawn.',
            );
          } catch (error) {
            setFailed(true);
            setStatus(
              error instanceof Error ? error.message : 'Could not save. Your entries remain here.',
            );
          } finally {
            lock.current = false;
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={!ready || busy} className="inquiry-fields">
          <legend className="sr-only">
            {faculty ? 'Faculty profile' : 'Vacancy'} content and approval
          </legend>
          <RequiredNote />
          {text('title', faculty ? 'Verified full name' : 'Vacancy title', 160, false, true)}
          {text('slug', 'URL slug', 160, false, true)}
          {faculty ? (
            <>
              {text('position', 'Verified designation', 160, false, true)}
              {text('department', 'Verified department or discipline', 120, false, true)}
              {text('specialty', 'Verified specialty (optional)', 200)}
              {text(
                'qualifications',
                'Verified qualifications (one per line; optional)',
                1800,
                true,
              )}
              {text('biography', 'Verified introduction (optional)', 4000, true)}
              <FormField id="faculty-group" label="Leadership section">
                <Select
                  id="faculty-group"
                  name="leadershipGroup"
                  defaultValue={String(fields.leadershipGroup ?? '')}
                >
                  <option value="">Faculty directory only</option>
                  {Object.entries(leadershipGroups).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField id="faculty-image" label="Approved portrait (optional)">
                <Select
                  id="faculty-image"
                  name="assetId"
                  defaultValue={String(fields.assetId ?? '')}
                >
                  <option value="">No approved portrait</option>
                  {images.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.alt}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField id="faculty-year" label="Verified appointment year (optional)">
                <TextField
                  id="faculty-year"
                  name="appointmentYear"
                  type="number"
                  min={1900}
                  max={new Date().getFullYear()}
                  defaultValue={
                    typeof fields.appointmentYear === 'number' ? fields.appointmentYear : ''
                  }
                />
              </FormField>
              {dateField('verifiedUntil', 'Current appointment verification expires')}
              {[
                ['currentAppointmentVerified', 'Management confirms this current appointment'],
                ['consentApproved', 'Permission to publish this public profile is approved'],
                [
                  'portraitApprovalConfirmed',
                  'Portrait rights and consent are approved for this profile',
                ],
                ['homeIntroduction', 'Include in the Home introduction'],
              ].map(([name, label]) => (
                <label className="approval-check" key={name}>
                  <Checkbox name={name} defaultChecked={fields[name] === true} /> {label}
                </label>
              ))}
            </>
          ) : (
            <>
              <FormField id="vacancy-category" label="Vacancy category">
                <Select
                  id="vacancy-category"
                  name="category"
                  defaultValue={String(fields.category ?? '')}
                >
                  <option value="">Choose a verified category</option>
                  {Object.entries(vacancyCategories).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField id="vacancy-employment" label="Verified employment type">
                <Select
                  id="vacancy-employment"
                  name="employmentType"
                  defaultValue={String(fields.employmentType ?? '')}
                >
                  <option value="">Choose employment type</option>
                  {Object.entries(employmentTypes).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </Select>
              </FormField>
              {text('location', 'Verified campus or location', 200, false, true)}
              {text('summary', 'Verified vacancy summary', 500, true, true)}
              {text('description', 'Verified role description', 6000, true, true)}
              {text('requirements', 'Verified requirements (one per line; optional)', 8000, true)}
              {text('applicationGuidance', 'Approved recruitment guidance (optional)', 1500, true)}
              {dateField('closesAt', 'Verified closing date and time')}
              <FormField id="vacancy-status" label="Recruitment status">
                <Select
                  id="vacancy-status"
                  name="recruitmentStatus"
                  defaultValue={String(fields.recruitmentStatus ?? 'closed')}
                >
                  <option value="closed">Closed</option>
                  <option value="open">Open</option>
                </Select>
              </FormField>
            </>
          )}
          {dateField('publishedAt', 'Publication date and time')}
          {text(
            'sourceReference',
            'Management verification / source reference (private)',
            1000,
            true,
          )}
          {!faculty && (
            <>
              {text('seoTitle', 'Search title (optional)', 80)}
              {text('seoDescription', 'Search description (optional)', 180)}
            </>
          )}
          <label className="approval-check">
            <Checkbox name="developmentOnly" defaultChecked={fields.developmentOnly !== false} />{' '}
            Development/test record (cannot publish)
          </label>
          {role === 'Admin' && (
            <label className="approval-check">
              <Checkbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> I
              confirm management verification, factual accuracy and all required permissions.{' '}
              <RequiredIndicator />
            </label>
          )}
          <div className="editor-actions">
            <Button type="submit" value="save-draft" loading={busy}>
              Save {faculty ? 'profile' : 'vacancy'} draft
            </Button>
            {record && (
              <>
                <Button type="submit" value="send-review" variant="outline">
                  Send for review
                </Button>
                {role === 'Admin' && (
                  <Button type="submit" value="publish" disabled={!confirmed}>
                    Approve {faculty ? 'profile' : 'vacancy'} publication
                  </Button>
                )}
                <Button type="submit" value="withdraw" variant="outline">
                  Unpublish
                </Button>
                <Button type="submit" value="archive" variant="outline">
                  Archive record
                </Button>
              </>
            )}
          </div>
        </fieldset>
      </form>
      <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : ''}>
        {status}
      </p>
      {record && (
        <Link className="text-link" href={`/studio/directory/${kind}/${record.id}`}>
          Open saved record
        </Link>
      )}
    </div>
  );
}
