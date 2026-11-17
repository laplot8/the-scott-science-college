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
  RequiredIndicator,
  RequiredNote,
} from '@/components/ui/primitives';
import { programCategories, intakeLabels, programDraftSchema } from '@/lib/content/programs';
import { karachiInput } from '@/lib/content/news';
import type { EditorProgram } from '@/services/program-editor';
import { VerifiedFaqFields, readFaqFields } from './verified-faq-fields';
import { useEditorReady } from './use-editor-ready';
import { AutoSlugField } from '@/components/studio/auto-slug-field';
import { MediaPickerModal } from '@/components/studio/media-picker-modal';
import { StudioStatusBadge } from '@/components/studio/studio-status-badge';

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
  const router = useRouter();
  const [record, setRecord] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState(
    initial?.state === 'draft' ? 'Program draft saved. It is private.' : '',
  );
  const [titleText, setTitleText] = useState(initial?.title ?? '');
  const [selectedAssetId, setSelectedAssetId] = useState(initial?.assetId ?? '');

  return (
    <div className="editor-workspace">
      <form
        method="post"
        className="editor-form"
        aria-busy={!ready || busy}
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const action =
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
              assetId: form.get('assetId') || selectedAssetId || null,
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
        <fieldset
          disabled={busy || !ready}
          className="inquiry-fields"
          style={{ border: 'none', padding: 0, margin: 0 }}
        >
          <legend className="sr-only">Program details</legend>

          <div className="studio-editor-layout">
            {/* Main Content Column */}
            <div className="studio-editor-main">
              {/* Basic Overview Card */}
              <div className="studio-card" style={{ padding: 24, marginBottom: 20 }}>
                <RequiredNote />
                <FormField id="program-title" label="Program title" required>
                  <TextField
                    id="program-title"
                    name="title"
                    required
                    aria-required="true"
                    minLength={3}
                    maxLength={160}
                    defaultValue={initial?.title}
                    onChange={(e) => setTitleText(e.target.value)}
                    placeholder="e.g. F.Sc. Pre-Medical"
                  />
                </FormField>

                <FormField id="program-slug" label="Program URL slug" required>
                  <AutoSlugField
                    id="program-slug"
                    name="slug"
                    defaultValue={initial?.slug ?? ''}
                    titleValue={titleText}
                    required
                  />
                </FormField>

                <div style={{ marginTop: 16 }}>
                  <FormField id="program-category" label="Verified program category">
                    <Select
                      id="program-category"
                      name="category"
                      defaultValue={initial?.category ?? ''}
                    >
                      <option value="">Not yet verified</option>
                      {Object.entries(programCategories).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                </div>

                <div style={{ marginTop: 16 }}>
                  <FormField id="program-summary" label="Program summary">
                    <Textarea
                      id="program-summary"
                      name="summary"
                      rows={3}
                      maxLength={500}
                      defaultValue={initial?.summary}
                      placeholder="Brief overview of the program's focus and academic outcome..."
                    />
                  </FormField>
                </div>

                <div style={{ marginTop: 16 }}>
                  <FormField id="program-description" label="Program description">
                    <Textarea
                      id="program-description"
                      name="description"
                      rows={6}
                      maxLength={6000}
                      defaultValue={initial?.description}
                      placeholder="Comprehensive details on the curriculum, faculty support, and student goals..."
                    />
                  </FormField>
                </div>
              </div>

              {/* Structure, Duration & Prerequisites */}
              <div className="studio-card" style={{ padding: 24, marginBottom: 20 }}>
                <h3
                  style={{
                    margin: '0 0 16px',
                    fontSize: '1rem',
                    color: 'var(--studio-navy)',
                    borderBottom: '1px solid var(--studio-border)',
                    paddingBottom: 8,
                  }}
                >
                  Structure & Eligibility
                </h3>

                <div className="editor-columns">
                  <FormField id="program-duration" label="Confirmed duration">
                    <TextField
                      id="program-duration"
                      name="duration"
                      maxLength={100}
                      defaultValue={initial?.duration}
                      placeholder="e.g. 2 Years (4 Semesters / Annual)"
                    />
                  </FormField>
                  <FormField id="program-accreditation" label="Confirmed accreditation">
                    <TextField
                      id="program-accreditation"
                      name="accreditation"
                      maxLength={500}
                      defaultValue={initial?.accreditation}
                      placeholder="e.g. Higher Education Commission (HEC) recognized"
                    />
                  </FormField>
                </div>

                <div style={{ marginTop: 16 }}>
                  <FormField id="program-eligibility" label="Confirmed eligibility">
                    <Textarea
                      id="program-eligibility"
                      name="eligibility"
                      rows={3}
                      maxLength={1000}
                      defaultValue={initial?.eligibility}
                      placeholder="Minimum marks, prerequisite subjects, or matriculation stream..."
                    />
                  </FormField>
                </div>

                <div style={{ marginTop: 16 }}>
                  <FormField id="program-structure" label="Confirmed program structure">
                    <Textarea
                      id="program-structure"
                      name="structure"
                      maxLength={2000}
                      rows={4}
                      defaultValue={initial?.structure}
                      placeholder="Term layout, examinations, lab sessions, and practical assessments..."
                    />
                  </FormField>
                </div>

                <div style={{ marginTop: 16 }}>
                  <FormField
                    id="program-affiliation"
                    label="Confirmed board / university affiliation"
                  >
                    <TextField
                      id="program-affiliation"
                      name="affiliation"
                      maxLength={300}
                      defaultValue={initial?.affiliation}
                      placeholder="e.g. Board of Intermediate Education Karachi (BIEK)"
                    />
                  </FormField>
                </div>
              </div>

              {/* Curriculum & Goals */}
              <div className="studio-card" style={{ padding: 24, marginBottom: 20 }}>
                <h3
                  style={{
                    margin: '0 0 16px',
                    fontSize: '1rem',
                    color: 'var(--studio-navy)',
                    borderBottom: '1px solid var(--studio-border)',
                    paddingBottom: 8,
                  }}
                >
                  Curriculum & Pathways
                </h3>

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
                    placeholder="Physics&#10;Chemistry&#10;Biology&#10;English"
                  />
                </FormField>

                <div style={{ marginTop: 16 }}>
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
                      placeholder="Physics + Chemistry + Biology&#10;Physics + Chemistry + Computer Science"
                    />
                  </FormField>
                </div>

                {(
                  [
                    ['studyGoals', 'Verified study goals', 300],
                    ['pathways', 'General education / career pathways (no guarantees)', 500],
                    ['facilities', 'Verified supporting facilities', 300],
                  ] as const
                ).map(([key, label, max]) => (
                  <div key={key} style={{ marginTop: 16 }}>
                    <FormField
                      id={`program-${key}`}
                      label={label}
                      hint={`One item per line; up to 12 items, ${max} characters each. Leave unknown details blank.`}
                    >
                      <Textarea
                        id={`program-${key}`}
                        name={key}
                        rows={3}
                        defaultValue={initial?.[key].join('\n')}
                        aria-describedby={`program-${key}-hint`}
                      />
                    </FormField>
                  </div>
                ))}
              </div>

              {/* Verified FAQs Card */}
              <div className="studio-card" style={{ padding: 24, marginBottom: 20 }}>
                <VerifiedFaqFields initial={initial?.faqs} />
              </div>

              {/* SEO Card */}
              <div className="studio-card" style={{ padding: 24 }}>
                <h3
                  style={{
                    margin: '0 0 16px',
                    fontSize: '1rem',
                    color: 'var(--studio-navy)',
                    borderBottom: '1px solid var(--studio-border)',
                    paddingBottom: 8,
                  }}
                >
                  Search Engine Optimization (SEO)
                </h3>
                <FormField id="program-seo-title" label="Program SEO title (optional)">
                  <TextField
                    id="program-seo-title"
                    name="seoTitle"
                    maxLength={80}
                    defaultValue={initial?.seoTitle}
                    placeholder="Custom page title for search engines"
                  />
                </FormField>

                <div style={{ marginTop: 16 }}>
                  <FormField
                    id="program-seo-description"
                    label="Program SEO description (optional)"
                  >
                    <Textarea
                      id="program-seo-description"
                      name="seoDescription"
                      maxLength={180}
                      defaultValue={initial?.seoDescription}
                      placeholder="Short search snippet description..."
                    />
                  </FormField>
                </div>
              </div>
            </div>

            {/* Right Settings Sidebar */}
            <div className="studio-editor-sidebar">
              {/* Status & Actions Card */}
              <div className="studio-card" style={{ padding: 20, marginBottom: 16 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 12,
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      color: 'var(--studio-text-muted)',
                      letterSpacing: '0.04em',
                    }}
                  >
                    Status & Workflow
                  </span>
                  <StudioStatusBadge state={record?.state ?? 'draft'} />
                </div>

                <p
                  style={{
                    fontSize: '0.82rem',
                    color: 'var(--studio-text-subtle)',
                    lineHeight: 1.45,
                    margin: '0 0 16px',
                  }}
                >
                  Leave unknown details blank. Publication requires a verified category and approval
                  reference. Saving a published program as a draft withdraws it until reapproval.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <Button type="submit" value="save-draft" loading={busy}>
                    Save program draft
                  </Button>
                  {record && (
                    <Button type="submit" value="send-review" variant="secondary" disabled={busy}>
                      Send program for review
                    </Button>
                  )}
                  {record && role === 'Admin' && (
                    <Button type="submit" value="publish" disabled={busy || !confirmed}>
                      Approve program publication
                    </Button>
                  )}
                </div>

                {status && (
                  <p
                    role={failed ? 'alert' : 'status'}
                    className={failed ? 'error' : ''}
                    style={{
                      marginTop: 12,
                      fontSize: '0.82rem',
                      padding: '8px 10px',
                      borderRadius: 6,
                      background: failed ? '#fef2f2' : '#f0fdf4',
                      color: failed ? '#991b1b' : '#166534',
                      border: `1px solid ${failed ? '#fecaca' : '#bbf7d0'}`,
                    }}
                  >
                    {status}
                  </p>
                )}
              </div>

              {/* Program Cover Image */}
              <div className="studio-card" style={{ padding: 20, marginBottom: 16 }}>
                <MediaPickerModal
                  images={images}
                  selectedId={selectedAssetId}
                  onSelect={(id) => setSelectedAssetId(id)}
                  name="assetId"
                  label="Approved program photograph"
                  hint="Select an approved campus or lab photograph."
                />

                <div style={{ marginTop: 12 }}>
                  <FormField id="program-caption" label="Verified photograph caption">
                    <TextField
                      id="program-caption"
                      name="imageCaption"
                      maxLength={300}
                      defaultValue={initial?.imageCaption}
                      placeholder="e.g. Physics practical laboratory session"
                    />
                  </FormField>
                </div>
              </div>

              {/* Intake & Ordering */}
              <div className="studio-card" style={{ padding: 20, marginBottom: 16 }}>
                <h4
                  style={{
                    margin: '0 0 12px',
                    fontSize: '0.84rem',
                    color: 'var(--studio-navy)',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  Intake & Order
                </h4>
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

                <div style={{ marginTop: 12 }}>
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
                </div>

                <div style={{ marginTop: 12 }}>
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
              </div>

              {/* Verification Reference */}
              <div className="studio-card" style={{ padding: 20, marginBottom: 16 }}>
                <FormField id="program-source" label="Program source / approval reference">
                  <Textarea
                    id="program-source"
                    name="sourceReference"
                    rows={2}
                    maxLength={1000}
                    defaultValue={initial?.sourceReference}
                    placeholder="e.g. Academic Council approval 2026-A"
                  />
                </FormField>

                <div className="editor-checks" style={{ marginTop: 12 }}>
                  <label>
                    <Checkbox
                      name="developmentOnly"
                      defaultChecked={initial?.developmentOnly ?? true}
                    />{' '}
                    Development/test program (cannot be published)
                  </label>
                </div>

                {record && role === 'Admin' && (
                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 12,
                      borderTop: '1px solid var(--studio-border)',
                    }}
                  >
                    <label
                      className="approval-check"
                      style={{ fontSize: '0.82rem', cursor: 'pointer' }}
                    >
                      <Checkbox
                        checked={confirmed}
                        onChange={(e) => setConfirmed(e.target.checked)}
                      />{' '}
                      I have verified this program’s current offering, category, details and media
                      permissions with the college. <RequiredIndicator />
                    </label>
                  </div>
                )}
              </div>

              {/* Navigation & Archival */}
              <div className="studio-card" style={{ padding: 20 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {record?.state === 'published' && (
                    <Button asChild variant="outline" size="sm">
                      <Link href={programListingHref(record)} target="_blank" rel="noreferrer">
                        View public listing ↗
                      </Link>
                    </Button>
                  )}
                  <Button asChild variant="outline" size="sm">
                    <Link href="/studio/programs">Back to programs</Link>
                  </Button>

                  {record && record.state !== 'archived' && (
                    <Button
                      type="button"
                      variant="text"
                      disabled={busy}
                      style={{ color: 'var(--studio-error)', marginTop: 8 }}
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
            </div>
          </div>
        </fieldset>
      </form>
    </div>
  );
}
