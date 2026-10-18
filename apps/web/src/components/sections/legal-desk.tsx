'use client';
import { clientFetch } from '@/lib/client-request';

import { useState } from 'react';
import { useConfirmation } from '@/components/ui/confirmation-provider';
import { Button } from '@/components/ui/button';
import { FormField, TextField, Textarea, Checkbox } from '@/components/ui/primitives';
import { Alert } from '@/components/ui/alert';
import { useToast } from '@/components/ui/toast-provider';
import { privacyTemplate, termsTemplate, type LegalDraft } from '@/lib/content/legal';
import { useEditorReady } from './use-editor-ready';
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
  const [record, setRecord] = useState<RecordDto | null>(null),
    [content, setContent] = useState<LegalDraft>(
      kind === 'privacy' ? privacyTemplate : termsTemplate,
    ),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [failed, setFailed] = useState(false),
    [confirm, setConfirm] = useState(false),
    ready = useEditorReady(),
    notify = useToast();
  const patch = <K extends keyof LegalDraft>(key: K, value: LegalDraft[K]) =>
    setContent((old) => ({ ...old, [key]: value }));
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
    <div className="legal-editor">
      <p className="notice">
        Requires institutional legal review. These private fields are review placeholders, not proof
        of compliance. No automatic deletion deadlines, officers, providers or legal obligations are
        invented. Manual save; unsaved text stays only in this tab.
      </p>
      <Button
        data-discard-changes
        disabled={busy || !ready}
        variant="outline"
        onClick={() => void load()}
      >
        Load saved policy and revisions
      </Button>
      <form
        method="post"
        className="inquiry-form"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <fieldset disabled={busy || !ready} className="inquiry-fields">
          <legend>Policy content</legend>
          {(['title', 'revisionLabel'] as const).map((key) => (
            <FormField
              id={`legal-${key}`}
              label={key === 'title' ? 'Document title' : 'Revision label'}
              key={key}
            >
              <TextField
                id={`legal-${key}`}
                value={content[key]}
                onChange={(e) => patch(key, e.target.value)}
                required
                maxLength={key === 'title' ? 160 : 80}
              />
            </FormField>
          ))}
          <FormField id="legal-intro" label="Introduction">
            <Textarea
              id="legal-intro"
              value={content.introduction}
              onChange={(e) => patch('introduction', e.target.value)}
              rows={4}
              maxLength={1500}
              required
            />
          </FormField>
          {(['effectiveDate', 'revisedDate'] as const).map((key) => (
            <FormField
              id={`legal-${key}`}
              key={key}
              label={
                key === 'effectiveDate'
                  ? 'Confirmed effective date (optional)'
                  : 'Confirmed revised date (optional)'
              }
            >
              <TextField
                id={`legal-${key}`}
                type="date"
                value={content[key] ?? ''}
                onChange={(e) => patch(key, e.target.value || null)}
              />
            </FormField>
          ))}
          {content.sections.map((section, index) => (
            <fieldset key={section.id} className="card">
              <legend>{section.id}</legend>
              <FormField id={`section-title-${index}`} label={`Section ${index + 1} heading`}>
                <TextField
                  id={`section-title-${index}`}
                  value={section.title}
                  maxLength={160}
                  required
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
              <FormField id={`section-body-${index}`} label={`Section ${index + 1} text`}>
                <Textarea
                  id={`section-body-${index}`}
                  value={section.body}
                  maxLength={5000}
                  rows={7}
                  required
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
            </fieldset>
          ))}
          <h2>Restricted approval register</h2>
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
            .filter((key) =>
              kind === 'privacy'
                ? key !== 'rightsPolicy'
                : ['sourceReference', 'reviewReference', 'rightsPolicy'].includes(key),
            )
            .map((key) => (
              <FormField key={key} id={`legal-${key}`} label={key}>
                <Textarea
                  id={`legal-${key}`}
                  value={content[key]}
                  onChange={(e) => patch(key, e.target.value)}
                  maxLength={
                    ['sourceReference', 'reviewReference', 'privacyContact'].includes(key)
                      ? 1000
                      : 2000
                  }
                  rows={3}
                />
              </FormField>
            ))}
          {Object.entries(reviewFlags)
            .filter(([key]) =>
              kind === 'privacy'
                ? ![
                    'intellectualPropertyConfirmed',
                    'submissionConductConfirmed',
                    'externalLinksConfirmed',
                  ].includes(key)
                : [
                    'institutionalReviewConfirmed',
                    'intellectualPropertyConfirmed',
                    'submissionConductConfirmed',
                    'externalLinksConfirmed',
                  ].includes(key),
            )
            .map(([key, label]) => (
              <label key={key} className="consent-line">
                <Checkbox
                  checked={content[key as keyof typeof reviewFlags]}
                  onChange={(e) => patch(key as keyof typeof reviewFlags, e.target.checked)}
                />
                {label}
              </label>
            ))}
          <FormField id="legal-published" label="Publication instant (ISO with timezone)">
            <TextField
              id="legal-published"
              value={content.publishedAt ?? ''}
              onChange={(e) => patch('publishedAt', e.target.value || null)}
            />
          </FormField>
          <label className="consent-line">
            <Checkbox
              checked={content.developmentOnly}
              onChange={(e) => patch('developmentOnly', e.target.checked)}
            />
            Synthetic / development only
          </label>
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
                  <label className="consent-line">
                    <Checkbox checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />I
                    confirm institutional approval and current accuracy.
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
        </fieldset>
      </form>
      {message && (
        <Alert
          title={failed ? 'Review required or request failed' : 'Policy save state'}
          tone={failed ? 'error' : 'success'}
        >
          <p>{message}</p>
        </Alert>
      )}
      {record?.history && (
        <>
          <h2>Recoverable revisions</h2>
          <ul>
            {record.history.map((h) => (
              <li key={h.version}>
                Version {h.version} · {h.action} · {h.at} · editor {h.actorId}{' '}
                <Button
                  disabled={busy}
                  variant="text"
                  onClick={() => void save('restore', h.version)}
                >
                  Recover version {h.version} as draft
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
