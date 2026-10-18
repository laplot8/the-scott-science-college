'use client';
import { apiData } from '@/lib/client-request';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { programListingHref } from '@/lib/content/program-presentation';
import { Button } from '@/components/ui/button';
import {
  FormField,
  TextField,
  Textarea,
  Select,
  Checkbox,
  Badge,
} from '@/components/ui/primitives';
import { programCategories, intakeLabels, programDraftSchema } from '@/lib/content/programs';
import { karachiInput } from '@/lib/content/news';
import type { EditorProgram } from '@/services/program-editor';
import { VerifiedFaqFields, readFaqFields } from './verified-faq-fields';
import { useEditorReady } from './use-editor-ready';
async function mutate(url: string, method: string, data: unknown) {
  return apiData<EditorProgram>(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}
export function ProgramEditor({
  initial,
  role,
  images,
}: {
  initial: EditorProgram | null;
  role: string;
  images: { id: string; alt: string }[];
}) {
  const ready = useEditorReady();
  const router = useRouter(),
    [record, setRecord] = useState(initial),
    [busy, setBusy] = useState(false),
    [confirmed, setConfirmed] = useState(false),
    [failed, setFailed] = useState(false),
    [status, setStatus] = useState(
      initial?.state === 'draft' ? 'Program draft saved. It is private.' : '',
    );
  return (
    <div className="editor-workspace">
      <Badge>{record?.state ?? 'New draft'}</Badge>
      <p>
        Leave unknown details blank. Publication requires a verified category and approval
        reference. Saving a published program as a draft withdraws it until reapproval.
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
            const values: Record<string, unknown> = {};
            for (const key of [
              'title',
              'slug',
              'summary',
              'description',
              'duration',
              'structure',
              'accreditation',
              'eligibility',
              'affiliation',
              'sourceReference',
              'imageCaption',
              'seoTitle',
              'seoDescription',
            ])
              values[key] = String(form.get(key) ?? '');
            const fields = programDraftSchema.parse({
              ...values,
              ...Object.fromEntries(
                ['studyGoals', 'pathways', 'facilities'].map((key) => [
                  key,
                  String(form.get(key) ?? '')
                    .split('\n')
                    .map((v) => v.trim())
                    .filter(Boolean),
                ]),
              ),
              faqs: readFaqFields(form),
              category: form.get('category') || null,
              subjects: String(form.get('subjects') ?? '')
                .split('\n')
                .map((v) => v.trim())
                .filter(Boolean),
              combinations: String(form.get('combinations') ?? '')
                .split('\n')
                .map((v) => v.trim())
                .filter(Boolean),
              assetId: form.get('assetId') || null,
              intakeStatus: form.get('intakeStatus'),
              sortOrder: Number(form.get('sortOrder')),
              publishedAt: form.get('publishedAt') ? `${form.get('publishedAt')}:00+05:00` : null,
              developmentOnly: form.has('developmentOnly'),
            });
            const saved = await mutate(
              record ? `/api/editor/programs/${record.id}` : '/api/editor/programs',
              record ? 'PATCH' : 'POST',
              record
                ? { ...fields, action, version: record.version, confirmAccuracy: confirmed }
                : fields,
            );
            setRecord(saved);
            setConfirmed(false);
            setStatus(
              saved.state === 'published'
                ? 'Program publication approved. Future releases stay private.'
                : saved.state === 'review'
                  ? 'Program sent for review.'
                  : 'Program draft saved. It is private.',
            );
            if (!record) router.replace(`/studio/programs/${saved.id}`);
            else router.refresh();
          } catch (error) {
            setFailed(true);
            setStatus(error instanceof Error ? error.message : 'The program could not be saved.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy || !ready} className="inquiry-fields">
          <legend className="sr-only">Program details</legend>
          <FormField id="program-title" label="Program title">
            <TextField
              id="program-title"
              name="title"
              required
              minLength={3}
              maxLength={160}
              defaultValue={initial?.title}
            />
          </FormField>
          <FormField id="program-slug" label="Program URL slug">
            <TextField
              id="program-slug"
              name="slug"
              required
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              maxLength={160}
              defaultValue={initial?.slug}
            />
          </FormField>
          <FormField id="program-category" label="Verified program category">
            <Select id="program-category" name="category" defaultValue={initial?.category ?? ''}>
              <option value="">Not yet verified</option>
              {Object.entries(programCategories).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField id="program-summary" label="Program summary">
            <Textarea
              id="program-summary"
              name="summary"
              rows={3}
              maxLength={500}
              defaultValue={initial?.summary}
            />
          </FormField>
          <FormField id="program-description" label="Program description">
            <Textarea
              id="program-description"
              name="description"
              rows={5}
              maxLength={6000}
              defaultValue={initial?.description}
            />
          </FormField>
          <div className="editor-columns">
            <FormField id="program-duration" label="Confirmed duration">
              <TextField
                id="program-duration"
                name="duration"
                maxLength={100}
                defaultValue={initial?.duration}
              />
            </FormField>
            <FormField id="program-intake" label="Verified intake status">
              <Select
                id="program-intake"
                name="intakeStatus"
                defaultValue={initial?.intakeStatus ?? 'unknown'}
              >
                {Object.entries(intakeLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
          <FormField id="program-eligibility" label="Confirmed eligibility">
            <Textarea
              id="program-eligibility"
              name="eligibility"
              rows={3}
              maxLength={1000}
              defaultValue={initial?.eligibility}
            />
          </FormField>
          <FormField id="program-structure" label="Confirmed program structure">
            <Textarea
              id="program-structure"
              name="structure"
              maxLength={2000}
              rows={4}
              defaultValue={initial?.structure}
            />
          </FormField>
          {(
            [
              ['studyGoals', 'Verified study goals', 300],
              ['pathways', 'General education / career pathways (no guarantees)', 500],
              ['facilities', 'Verified supporting facilities', 300],
            ] as const
          ).map(([key, label, max]) => (
            <FormField
              key={key}
              id={`program-${key}`}
              label={label}
              hint={`One item per line; up to 12 items, ${max} characters each. Leave unknown details blank.`}
            >
              <Textarea
                id={`program-${key}`}
                name={key}
                rows={4}
                defaultValue={initial?.[key].join('\n')}
                aria-describedby={`program-${key}-hint`}
              />
            </FormField>
          ))}
          <FormField id="program-accreditation" label="Confirmed accreditation">
            <TextField
              id="program-accreditation"
              name="accreditation"
              maxLength={500}
              defaultValue={initial?.accreditation}
            />
          </FormField>
          <VerifiedFaqFields initial={initial?.faqs} />
          <FormField
            id="program-subjects"
            label="Confirmed subjects"
            hint="One subject per line; leave blank if unverified."
          >
            <Textarea
              id="program-subjects"
              name="subjects"
              rows={4}
              defaultValue={initial?.subjects.join('\n')}
              aria-describedby="program-subjects-hint"
            />
          </FormField>
          <FormField
            id="program-combinations"
            label="Confirmed subject combinations"
            hint="One complete combination per line."
          >
            <Textarea
              id="program-combinations"
              name="combinations"
              rows={3}
              defaultValue={initial?.combinations.join('\n')}
              aria-describedby="program-combinations-hint"
            />
          </FormField>
          <FormField id="program-affiliation" label="Confirmed board / university affiliation">
            <TextField
              id="program-affiliation"
              name="affiliation"
              maxLength={300}
              defaultValue={initial?.affiliation}
            />
          </FormField>
          <FormField id="program-image" label="Approved program photograph">
            <Select id="program-image" name="assetId" defaultValue={initial?.assetId ?? ''}>
              <option value="">No approved photograph</option>
              {images.map((image) => (
                <option key={image.id} value={image.id}>
                  {image.alt}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField id="program-caption" label="Verified photograph caption">
            <TextField
              id="program-caption"
              name="imageCaption"
              maxLength={300}
              defaultValue={initial?.imageCaption}
            />
          </FormField>
          <div className="editor-columns">
            <FormField id="program-sort" label="Program sort order">
              <TextField
                id="program-sort"
                name="sortOrder"
                type="number"
                min={0}
                max={10000}
                defaultValue={initial?.sortOrder ?? 0}
              />
            </FormField>
            <FormField
              id="program-release"
              label="Program publication date & time"
              hint="Pakistan time (UTC+05:00)."
            >
              <TextField
                id="program-release"
                name="publishedAt"
                type="datetime-local"
                defaultValue={karachiInput(initial?.publishedAt)}
                aria-describedby="program-release-hint"
              />
            </FormField>
          </div>
          <FormField id="program-source" label="Program source / approval reference">
            <Textarea
              id="program-source"
              name="sourceReference"
              rows={3}
              maxLength={1000}
              defaultValue={initial?.sourceReference}
            />
          </FormField>
          <FormField id="program-seo-title" label="Program SEO title (optional)">
            <TextField
              id="program-seo-title"
              name="seoTitle"
              maxLength={80}
              defaultValue={initial?.seoTitle}
            />
          </FormField>
          <FormField id="program-seo-description" label="Program SEO description (optional)">
            <Textarea
              id="program-seo-description"
              name="seoDescription"
              maxLength={180}
              defaultValue={initial?.seoDescription}
            />
          </FormField>
          <label className="approval-check">
            <Checkbox name="developmentOnly" defaultChecked={initial?.developmentOnly ?? true} />{' '}
            Development/test program (cannot be published)
          </label>
          {record && role === 'Admin' && (
            <label className="approval-check">
              <Checkbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> I
              have verified this program’s current offering, category, details and media permissions
              with the college.
            </label>
          )}
          <div className="editor-actions">
            <Button type="submit" value="save-draft" loading={busy}>
              Save program draft
            </Button>
            {record && (
              <Button type="submit" value="send-review" variant="secondary">
                Send program for review
              </Button>
            )}
            {record && role === 'Admin' && (
              <Button type="submit" value="publish" disabled={!confirmed}>
                Approve program publication
              </Button>
            )}
          </div>
        </fieldset>
      </form>
      <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : ''}>
        {status}
      </p>
      <div className="editor-actions">
        <Link href="/studio/programs">Back to programs</Link>
        {record?.state === 'published' && (
          <Link href={programListingHref(record)}>View public listing</Link>
        )}
        {record && record.state !== 'archived' && (
          <Button
            type="button"
            variant="text"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setFailed(false);
              try {
                setRecord(
                  await mutate(`/api/editor/programs/${record.id}`, 'DELETE', {
                    version: record.version,
                  }),
                );
                setStatus('Program archived. Its data is retained.');
                router.refresh();
              } catch (error) {
                setFailed(true);
                setStatus(error instanceof Error ? error.message : 'Archival failed.');
              } finally {
                setBusy(false);
              }
            }}
          >
            Archive program
          </Button>
        )}
      </div>
    </div>
  );
}
