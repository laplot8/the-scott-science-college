'use client';
import { clientFetch } from '@/lib/client-request';

import { useState, useEffect } from 'react';
import { useConfirmation } from '@/components/ui/confirmation-provider';
import { Button } from '@/components/ui/button';
import {
  FormField,
  TextField,
  Textarea,
  Checkbox,
  RequiredIndicator,
  RequiredNote,
} from '@/components/ui/primitives';
import { Alert } from '@/components/ui/alert';
import { useToast } from '@/components/ui/toast-provider';
import { privacyTemplate, termsTemplate, type LegalDraft } from '@/lib/content/legal';
import { useEditorReady } from './use-editor-ready';
import { StudioStatusBadge } from '@/components/studio/studio-status-badge';
import { Scale, History } from 'lucide-react';

type RecordDto = {
  id: string;
  version: number;
  state: string;
  content: LegalDraft;
  history?: { version: number; action: string; at: string; actorId: string }[];
};

const reviewFlags = {
  institutionalReviewConfirmed: 'Institutional legal and management review confirmed',
  collectionMappingConfirmed: 'Implemented collection mapping verified',
  retentionConfirmed: 'Retention and disposal process confirmed',
  processorsConfirmed: 'Actual service providers confirmed',
  minorsConfirmed: 'Guardian and minor process confirmed',
  contactConfirmed: 'Private contact and correction channel confirmed',
  intellectualPropertyConfirmed: 'Media ownership and reuse wording confirmed',
  submissionConductConfirmed: 'Submission conduct and intended use confirmed',
  externalLinksConfirmed: 'External-link wording confirmed',
} as const;

export function LegalDesk({
  role,
  kind = 'privacy',
}: {
  role: string;
  kind?: 'privacy' | 'terms';
}) {
  const askConfirmation = useConfirmation();
  const [record, setRecord] = useState<RecordDto | null>(null);
  const [content, setContent] = useState<LegalDraft>(
    kind === 'privacy' ? privacyTemplate : termsTemplate,
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const ready = useEditorReady();
  const notify = useToast();

  const isPrivacy = kind === 'privacy';
  const title = isPrivacy ? 'Privacy Policy' : 'Terms of Use';

  useEffect(() => {
    let ignore = false;
    clientFetch(`/api/editor/website/${kind}`)
      .then((res) => res.json())
      .then(async (list) => {
        if (ignore) return;
        if (!list.success) throw new Error(list.error?.message ?? 'Unable to load legal policy.');
        if (!list.data.items[0]) return;
        const row = list.data.items[0];
        const res = await clientFetch(`/api/editor/website/${kind}/${row.id}`);
        const result = await res.json();
        if (!ignore && !result.success)
          throw new Error(result.error?.message ?? 'Unable to load policy.');
        if (!ignore) {
          setRecord(result.data);
          setContent(result.data.content);
        }
      })
      .catch((error) => {
        if (ignore) return;
        setFailed(true);
        setMessage(error instanceof Error ? error.message : 'Could not load policy. Please retry.');
      });
    return () => {
      ignore = true;
    };
  }, [kind]);

  const patch = <K extends keyof LegalDraft>(k: K, value: LegalDraft[K]) =>
    setContent((old) => ({ ...old, [k]: value }));

  async function load() {
    setBusy(true);
    try {
      const list = await (await clientFetch(`/api/editor/website/${kind}`)).json();
      if (!list.success) throw new Error(list.error.message);
      const row = list.data.items[0];
      if (!row) {
        setMessage('No stored draft. Review the template and create a draft.');
        return;
      }
      const result = await (await clientFetch(`/api/editor/website/${kind}/${row.id}`)).json();
      if (!result.success) throw new Error(result.error.message);
      setRecord(result.data);
      setContent(result.data.content);
      setFailed(false);
      setMessage('Loaded saved content and revision history.');
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : 'Unable to load. Retry.');
    } finally {
      setBusy(false);
    }
  }

  async function save(action = 'save-draft', revision?: number) {
    if (
      action === 'archive' &&
      !(await askConfirmation({
        title: 'Archive this policy?',
        description: 'The public final text will be withdrawn. Revisions remain recoverable.',
        confirmLabel: 'Archive',
        destructive: true,
      }))
    )
      return;
    setBusy(true);
    try {
      const result = await (
        await clientFetch(`/api/editor/website/${kind}${record ? `/${record.id}` : ''}`, {
          method: record ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            record
              ? {
                  version: record.version,
                  action,
                  content,
                  confirmAccuracy: confirm,
                  ...(revision !== undefined ? { revision } : {}),
                }
              : { content },
          ),
        })
      ).json();
      if (!result.success)
        throw new Error(
          `${result.error.message} ${Object.values(result.error.fields ?? {})
            .flat()
            .join(' ')}`,
        );
      setRecord(result.data);
      setContent(result.data.content);
      setConfirm(false);
      setFailed(false);
      setMessage(
        `Saved ${result.data.state}, version ${result.data.version}. Approval is required again after editing or recovery.`,
      );
      notify('Legal content saved.', 'success');
    } catch (error) {
      setFailed(true);
      setMessage(
        error instanceof Error ? error.message : 'Unable to save. Your edits remain here.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="legal-editor" style={{ maxWidth: 1040, margin: '0 auto' }}>
      <div className="studio-card" style={{ padding: 24, marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: '#e0f2fe',
              color: 'var(--studio-blue)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Scale size={20} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--studio-navy)' }}>
              {title} Administration
            </h2>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--studio-text-subtle)' }}>
              Manage official institutional legal disclosures, data policies, and terms of service.
            </p>
          </div>
        </div>

        <p
          className="notice"
          style={{
            fontSize: '0.86rem',
            color: 'var(--studio-text-muted)',
            lineHeight: 1.5,
            margin: '0 0 16px',
          }}
        >
          Requires institutional legal review. These private fields are review placeholders, not
          proof of compliance. No automatic deletion deadlines, officers, providers or legal
          obligations are invented. Manual save; unsaved text stays only in this tab.
        </p>

        <Button
          data-discard-changes
          disabled={busy || !ready}
          variant="outline"
          onClick={() => void load()}
        >
          Load saved policy and revisions
        </Button>
      </div>

      <form
        method="post"
        className="inquiry-form"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <fieldset
          disabled={busy || !ready}
          className="inquiry-fields"
          style={{ border: 'none', padding: 0, margin: 0 }}
        >
          <legend className="sr-only">Policy content</legend>

          <div className="studio-card" style={{ padding: 24, marginBottom: 24 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 20,
                paddingBottom: 12,
                borderBottom: '1px solid var(--studio-border)',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--studio-navy)' }}>
                Document Metadata & Overview
              </h3>
              {record && <StudioStatusBadge state={record.state} />}
            </div>

            <div className="editor-columns">
              <FormField id="legal-title" label="Document title">
                <TextField
                  id="legal-title"
                  value={content.title}
                  onChange={(e) => patch('title', e.target.value)}
                  required
                  maxLength={160}
                />
              </FormField>

              <FormField id="legal-revisionLabel" label="Revision label">
                <TextField
                  id="legal-revisionLabel"
                  value={content.revisionLabel}
                  onChange={(e) => patch('revisionLabel', e.target.value)}
                  required
                  maxLength={80}
                  placeholder="e.g. Version 1.0 (2026 Release)"
                />
              </FormField>
            </div>

            <div style={{ marginTop: 16 }}>
              <FormField id="legal-intro" label="Introduction">
                <Textarea
                  id="legal-intro"
                  value={content.introduction}
                  onChange={(e) => patch('introduction', e.target.value)}
                  rows={4}
                  maxLength={1500}
                  required
                  placeholder="Official opening statement of policy purpose and scope..."
                />
              </FormField>
            </div>

            <div className="editor-columns" style={{ marginTop: 16 }}>
              <FormField id="legal-effectiveDate" label="Confirmed effective date (optional)">
                <TextField
                  id="legal-effectiveDate"
                  type="date"
                  value={content.effectiveDate ?? ''}
                  onChange={(e) => patch('effectiveDate', e.target.value || null)}
                />
              </FormField>

              <FormField id="legal-revisedDate" label="Confirmed revised date (optional)">
                <TextField
                  id="legal-revisedDate"
                  type="date"
                  value={content.revisedDate ?? ''}
                  onChange={(e) => patch('revisedDate', e.target.value || null)}
                />
              </FormField>
            </div>
          </div>

          {/* Section Editors */}
          <div className="studio-card" style={{ padding: 24, marginBottom: 24 }}>
            <h3
              style={{
                margin: '0 0 16px',
                fontSize: '1.1rem',
                color: 'var(--studio-navy)',
                paddingBottom: 12,
                borderBottom: '1px solid var(--studio-border)',
              }}
            >
              Document Sections ({content.sections.length})
            </h3>
            <RequiredNote />

            {content.sections.map((section, index) => (
              <fieldset
                key={section.id}
                className="card"
                style={{
                  border: '1px solid var(--studio-border)',
                  borderRadius: 8,
                  padding: 16,
                  marginBottom: 16,
                  background: '#f8fafc',
                }}
              >
                <legend
                  style={{
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    color: 'var(--studio-navy)',
                    padding: '0 6px',
                  }}
                >
                  Section #{index + 1}: {section.id}
                </legend>

                <FormField
                  id={`section-title-${index}`}
                  label={`Section ${index + 1} heading`}
                  required
                >
                  <TextField
                    id={`section-title-${index}`}
                    value={section.title}
                    maxLength={160}
                    required
                    aria-required="true"
                    onChange={(e) =>
                      patch(
                        'sections',
                        content.sections.map((row, i) =>
                          i === index ? { ...row, title: e.target.value } : row,
                        ),
                      )
                    }
                  />
                </FormField>

                <div style={{ marginTop: 12 }}>
                  <FormField
                    id={`section-body-${index}`}
                    label={`Section ${index + 1} text`}
                    required
                  >
                    <Textarea
                      id={`section-body-${index}`}
                      value={section.body}
                      maxLength={5000}
                      rows={6}
                      required
                      aria-required="true"
                      onChange={(e) =>
                        patch(
                          'sections',
                          content.sections.map((row, i) =>
                            i === index ? { ...row, body: e.target.value } : row,
                          ),
                        )
                      }
                    />
                  </FormField>
                </div>
              </fieldset>
            ))}
          </div>

          {/* Restricted Approval Register */}
          <div className="studio-card" style={{ padding: 24, marginBottom: 24 }}>
            <h2
              style={{
                margin: '0 0 16px',
                fontSize: '1.1rem',
                color: 'var(--studio-navy)',
                paddingBottom: 12,
                borderBottom: '1px solid var(--studio-border)',
              }}
            >
              Restricted approval register
            </h2>

            {(
              [
                'sourceReference',
                'reviewReference',
                'retentionPolicy',
                'processorRegister',
                'privacyContact',
                'minorPolicy',
                'rightsPolicy',
              ] as const
            )
              .filter((k) =>
                kind === 'privacy'
                  ? k !== 'rightsPolicy'
                  : ['sourceReference', 'reviewReference', 'rightsPolicy'].includes(k),
              )
              .map((k) => (
                <div key={k} style={{ marginBottom: 14 }}>
                  <FormField id={`legal-${k}`} label={k}>
                    <Textarea
                      id={`legal-${k}`}
                      value={content[k]}
                      onChange={(e) => patch(k, e.target.value)}
                      maxLength={
                        ['sourceReference', 'reviewReference', 'privacyContact'].includes(k)
                          ? 1000
                          : 2000
                      }
                      rows={2}
                    />
                  </FormField>
                </div>
              ))}

            <div
              style={{
                marginTop: 20,
                padding: 16,
                borderRadius: 8,
                background: '#f8fafc',
                border: '1px solid var(--studio-border)',
              }}
            >
              <h4 style={{ margin: '0 0 12px', fontSize: '0.88rem', color: 'var(--studio-navy)' }}>
                Required Institutional Confirmations
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {Object.entries(reviewFlags)
                  .filter(([k]) =>
                    kind === 'privacy'
                      ? ![
                          'intellectualPropertyConfirmed',
                          'submissionConductConfirmed',
                          'externalLinksConfirmed',
                        ].includes(k)
                      : [
                          'institutionalReviewConfirmed',
                          'intellectualPropertyConfirmed',
                          'submissionConductConfirmed',
                          'externalLinksConfirmed',
                        ].includes(k),
                  )
                  .map(([k, label]) => (
                    <label
                      key={k}
                      className="consent-line"
                      style={{ fontSize: '0.84rem', cursor: 'pointer' }}
                    >
                      <Checkbox
                        checked={content[k as keyof typeof reviewFlags]}
                        onChange={(e) => patch(k as keyof typeof reviewFlags, e.target.checked)}
                      />
                      {label}
                    </label>
                  ))}
              </div>
            </div>

            <div style={{ marginTop: 16 }}>
              <FormField id="legal-published" label="Publication instant (ISO with timezone)">
                <TextField
                  id="legal-published"
                  value={content.publishedAt ?? ''}
                  onChange={(e) => patch('publishedAt', e.target.value || null)}
                  placeholder="e.g. 2026-10-15T09:00:00+05:00"
                />
              </FormField>
            </div>

            <div style={{ marginTop: 12 }}>
              <label className="consent-line" style={{ fontSize: '0.84rem', cursor: 'pointer' }}>
                <Checkbox
                  checked={content.developmentOnly}
                  onChange={(e) => patch('developmentOnly', e.target.checked)}
                />
                Synthetic / development only
              </label>
            </div>

            <div
              style={{
                display: 'flex',
                gap: 12,
                alignItems: 'center',
                flexWrap: 'wrap',
                marginTop: 24,
                paddingTop: 16,
                borderTop: '1px solid var(--studio-border)',
              }}
            >
              <Button type="submit">
                {busy ? 'Saving…' : record ? 'Save draft' : 'Create legal draft'}
              </Button>
              {record && (
                <div className="editor-actions">
                  <Button type="button" variant="outline" onClick={() => void save('send-review')}>
                    Send for legal review
                  </Button>
                  {role === 'Admin' && (
                    <>
                      <label
                        className="consent-line"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: '0.84rem',
                          cursor: 'pointer',
                          marginRight: 6,
                        }}
                      >
                        <Checkbox
                          checked={confirm}
                          onChange={(e) => setConfirm(e.target.checked)}
                        />
                        I confirm institutional approval and current accuracy. <RequiredIndicator />
                      </label>
                      <Button type="button" onClick={() => void save('publish')}>
                        Publish approved policy
                      </Button>
                    </>
                  )}
                  <Button type="button" variant="outline" onClick={() => void save('archive')}>
                    Archive policy
                  </Button>
                </div>
              )}
            </div>
          </div>
        </fieldset>
      </form>

      {message && (
        <div style={{ marginBottom: 24 }}>
          <Alert
            title={failed ? 'Review required or request failed' : 'Policy save state'}
            tone={failed ? 'error' : 'success'}
          >
            <p>{message}</p>
          </Alert>
        </div>
      )}

      {record?.history && (
        <div className="studio-card" style={{ padding: 24, marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <History size={18} style={{ color: 'var(--studio-navy)' }} />
            <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--studio-navy)' }}>
              Recoverable revisions
            </h2>
          </div>

          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {record.history.map((h) => (
              <li
                key={h.version}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 0',
                  borderBottom: '1px solid var(--studio-border)',
                  fontSize: '0.85rem',
                }}
              >
                <div>
                  <strong>Version {h.version}</strong> ·{' '}
                  <span style={{ textTransform: 'capitalize' }}>{h.action}</span> ·{' '}
                  <span style={{ color: 'var(--studio-text-subtle)' }}>{h.at}</span> ·{' '}
                  <span style={{ color: 'var(--studio-text-muted)' }}>editor {h.actorId}</span>
                </div>
                <Button
                  disabled={busy}
                  variant="text"
                  size="sm"
                  onClick={() => void save('restore', h.version)}
                >
                  Recover version {h.version} as draft
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
