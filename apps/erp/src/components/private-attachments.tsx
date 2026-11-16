'use client';
import { useRef, useState } from 'react';
import { Field, Feedback, Save, safeForm, useDomainAction } from './domain-forms';
export interface AttachmentRow {
  id: string;
  version: number;
  name: string;
  bytes: number;
  state: string;
  scan: string;
  visibility?: 'Public' | 'Internal';
  canChange?: boolean;
}
export function PrivateAttachments({
  area,
  uploadPath,
  files,
  editable,
  csrf,
  reload,
  visibility = false,
  internal = false,
}: {
  area: 'learning' | 'communications' | 'payroll';
  uploadPath: string;
  files: AttachmentRow[];
  editable: boolean;
  csrf: string;
  reload: () => void;
  visibility?: boolean;
  internal?: boolean;
}) {
  const action = useDomainAction(area, csrf),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    pending = useRef<{ signature: string; key: string } | null>(null);
  return (
    <div className="private-files">
      <h4>Private attachments</h4>
      <p>
        This workspace accepts local test attachments only: UTF-8 .txt or .md, up to 64 KiB. Test
        files must begin with the word “Synthetic”. Quarantined or unscanned files cannot be
        downloaded. Limit: 50 retained attachments and 1 MiB per user in this module.
      </p>
      <Feedback error={error || action.error} message={message || action.message} />
      {!files.length && <p>No attached files.</p>}
      <ul>
        {files.map((f) => (
          <li key={f.id}>
            {f.name} · {f.bytes} bytes · {f.state} / {f.scan}
            {f.visibility
              ? ` · ${f.visibility === 'Public' ? 'Private audience' : 'Assigned handlers only'}`
              : ''}{' '}
            {f.state === 'Clean' ? (
              <a href={`/api/${area}/files/${f.id}`}>Download {f.name}</a>
            ) : (
              <span>Download blocked</span>
            )}
            {editable && f.canChange !== false && (
              <div className="actions">
                <button
                  disabled={busy || action.busy}
                  onClick={async () => {
                    if (
                      await action.run(
                        `files/${f.id}/scan`,
                        { version: f.version },
                        'POST',
                        'Scan result recorded; unavailable/rejected files remain blocked.',
                      )
                    )
                      reload();
                  }}
                >
                  {f.scan === 'Unavailable' ? 'Retry scan' : 'Scan synthetic text'}
                </button>
                <button
                  disabled={busy || action.busy}
                  onClick={async () => {
                    if (
                      await action.run(
                        `files/${f.id}/unlink`,
                        { version: f.version },
                        'POST',
                        'Attachment unlinked; private history/bytes retained.',
                      )
                    )
                      reload();
                  }}
                >
                  Unlink attachment
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editable && (
        <form
          {...safeForm}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              data = new FormData(form),
              file = data.get('file');
            if (!(file instanceof File) || !file.size) return;
            setBusy(true);
            setError('');
            setMessage('');
            const suffix = visibility ? '/' + String(data.get('visibility') ?? 'Public') : '',
              signature = [uploadPath, suffix, file.name, file.size, file.lastModified].join(':');
            if (pending.current?.signature !== signature)
              pending.current = { signature, key: crypto.randomUUID() };
            try {
              const response = await fetch(`/api/${area}/${uploadPath}${suffix}`, {
                method: 'POST',
                credentials: 'same-origin',
                signal: AbortSignal.timeout(20000),
                headers: {
                  'Content-Type': file.type || 'text/plain',
                  'X-File-Name': file.name,
                  'X-CSRF-Token': csrf,
                  'Idempotency-Key': pending.current.key,
                },
                body: file,
              });
              const result = (await response.json()) as {
                ok: boolean;
                error?: { message?: string };
              };
              if (!response.ok || !result.ok)
                throw new Error(result.error?.message ?? 'Upload failed. Retry the same file.');
              pending.current = null;
              setMessage('Uploaded into quarantine. Scan explicitly before publication/access.');
              form.reset();
              reload();
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Upload failed. Retry the same file.');
            } finally {
              setBusy(false);
            }
          }}
        >
          {visibility && (
            <Field name="visibility" label="Attachment visibility">
              <select name="visibility">
                <option value="Public">Ticket/notice audience</option>
                {internal && <option value="Internal">Assigned handlers only</option>}
              </select>
            </Field>
          )}
          <Field name="file" label="Synthetic private text file">
            <input type="file" name="file" required accept=".txt,.md,text/plain,text/markdown" />
          </Field>
          <Save busy={busy || action.busy}>Upload into quarantine</Save>
        </form>
      )}
    </div>
  );
}
