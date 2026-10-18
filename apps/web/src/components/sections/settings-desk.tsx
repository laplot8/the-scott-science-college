'use client';
import { clientFetch } from '@/lib/client-request';

import { useState } from 'react';
import { useConfirmation } from '@/components/ui/confirmation-provider';
import { Button } from '@/components/ui/button';
import { FormField, TextField, Textarea, Select, Checkbox } from '@/components/ui/primitives';
import { Alert } from '@/components/ui/alert';
import { useToast } from '@/components/ui/toast-provider';
import { type SettingKey } from '@/lib/content/studio';
import { useEditorReady } from './use-editor-ready';
type Settings = {
  key: SettingKey;
  version: number;
  state: string;
  value: Record<string, unknown> | null;
  sourceReference: string;
  expiresAt: string | null;
  history: { version: number; action: string; at: string; actorId: string }[];
};
export function SettingsDesk({ role }: { role: string }) {
  const askConfirmation = useConfirmation();
  const [key, setKey] = useState<SettingKey>('publicContact'),
    [record, setRecord] = useState<Settings | null>(null),
    [value, setValue] = useState<Record<string, unknown>>({}),
    [source, setSource] = useState(''),
    [expiry, setExpiry] = useState(''),
    [hours, setHours] = useState(''),
    [socials, setSocials] = useState(''),
    [features, setFeatures] = useState(''),
    [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [failed, setFailed] = useState(false),
    ready = useEditorReady(),
    notify = useToast();
  const text = (name: string) => (typeof value[name] === 'string' ? (value[name] as string) : '');
  const patch = (name: string, data: unknown) => setValue((old) => ({ ...old, [name]: data }));
  function adopt(row: Settings) {
    setRecord(row);
    setValue(row.value ?? {});
    setSource(row.sourceReference);
    setExpiry(row.expiresAt ?? '');
    const data = row.value ?? {};
    setHours(
      Array.isArray(data.officeHours)
        ? data.officeHours
            .map((v: { label: string; hours: string }) => `${v.label} | ${v.hours}`)
            .join('\n')
        : '',
    );
    setSocials(
      Array.isArray(data.socials)
        ? data.socials
            .map((v: { label: string; url: string }) => `${v.label} | ${v.url}`)
            .join('\n')
        : '',
    );
    setFeatures(
      Array.isArray(data.features)
        ? data.features
            .map((v: { title: string; description: string }) => `${v.title} | ${v.description}`)
            .join('\n')
        : '',
    );
    setConfirm(false);
  }
  async function load() {
    setBusy(true);
    try {
      const result = await (await clientFetch(`/api/editor/settings?key=${key}`)).json();
      if (!result.success) throw new Error(result.error.message);
      adopt(result.data);
      setFailed(false);
      setMessage('Loaded saved settings. Changes require manual save and approval.');
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : 'Unable to load. Retry.');
    } finally {
      setBusy(false);
    }
  }
  function pairs(input: string, a: string, b: string) {
    return input
      .split('\n')
      .filter((line) => line.trim())
      .map((line) => {
        const at = line.indexOf('|');
        if (at < 1) throw new Error('Use a label, a vertical bar and its value on each line.');
        return { [a]: line.slice(0, at).trim(), [b]: line.slice(at + 1).trim() };
      });
  }
  function packed() {
    if (key === 'organization') return { name: 'The Scott Science College', url: text('url') };
    if (key === 'publicContact')
      return {
        ...(text('address').trim() ? { address: text('address').trim() } : {}),
        ...(text('email').trim() ? { email: text('email').trim() } : {}),
        ...(text('phone').trim() ? { phone: text('phone').trim() } : {}),
        ...(value.coordinates ? { coordinates: value.coordinates } : {}),
        officeHours: pairs(hours, 'label', 'hours'),
        socials: pairs(socials, 'label', 'url'),
      };
    if (key === 'homeContent')
      return {
        ...(text('introduction').trim() ? { introduction: text('introduction').trim() } : {}),
        ...(text('logoAssetId') ? { logoAssetId: text('logoAssetId') } : {}),
        ...(text('heroAssetId') ? { heroAssetId: text('heroAssetId') } : {}),
        ...(text('heroCaption') ? { heroCaption: text('heroCaption') } : {}),
        features: pairs(features, 'title', 'description'),
      };
    return value;
  }
  async function save(action = 'save-draft', revision?: number) {
    if (!record) return;
    if (
      action === 'archive' &&
      !(await askConfirmation({
        title: 'Archive these settings?',
        description: 'Approved public values will be withheld until republished.',
        confirmLabel: 'Archive',
        destructive: true,
      }))
    )
      return;
    setBusy(true);
    try {
      const result = await (
        await clientFetch('/api/editor/settings', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            key,
            version: record.version,
            action,
            value: packed(),
            sourceReference: source,
            expiresAt: expiry || null,
            confirmAccuracy: confirm,
            ...(revision !== undefined ? { revision } : {}),
          }),
        })
      ).json();
      if (!result.success)
        throw new Error(
          `${result.error.message} ${Object.values(result.error.fields ?? {})
            .flat()
            .join(' ')}`,
        );
      adopt(result.data);
      setFailed(false);
      setMessage(
        `Saved ${result.data.state}. Reload to view the complete audit history. Public values require WebsiteAdmin approval.`,
      );
      notify('Settings saved.', 'success');
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : 'Save failed. Your entries remain here.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="legal-editor">
      <p>
        Institutional settings require verified facts. Saving a draft withdraws the previous public
        approval. Private server secrets and SMTP credentials are configured outside this editor.
      </p>
      <FormField id="settings-key" label="Settings area">
        <Select
          id="settings-key"
          value={key}
          onChange={(e) => {
            setKey(e.target.value as SettingKey);
            setRecord(null);
            setMessage('Load the selected area before editing.');
          }}
        >
          {Object.entries({
            publicContact: 'Contact and social links',
            homeContent: 'Home introduction and features',
            organization: 'Verified organization origin',
            seoDefaults: 'SEO defaults',
          }).map(([v, label]) => (
            <option value={v} key={v}>
              {label}
            </option>
          ))}
        </Select>
      </FormField>
      <Button data-discard-changes disabled={busy || !ready} onClick={() => void load()}>
        Load settings
      </Button>
      {record && (
        <form
          method="post"
          className="inquiry-form"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <fieldset className="inquiry-fields" disabled={busy || !ready}>
            <legend>
              {record.state} · version {record.version}
            </legend>
            {(key === 'publicContact'
              ? ['address', 'phone', 'email']
              : key === 'homeContent'
                ? ['introduction']
                : key === 'organization'
                  ? ['name', 'url']
                  : ['title', 'description']
            ).map((name) => (
              <FormField key={name} id={`setting-${name}`} label={name}>
                <TextField
                  id={`setting-${name}`}
                  value={
                    key === 'organization' && name === 'name'
                      ? 'The Scott Science College'
                      : text(name)
                  }
                  readOnly={key === 'organization' && name === 'name'}
                  maxLength={name === 'description' ? 180 : 500}
                  onChange={(e) => patch(name, e.target.value)}
                />
              </FormField>
            ))}
            {key === 'organization' && (
              <p>
                The verified HTTPS canonical origin must match the separately configured production
                APP_URL before indexing can be enabled. This editor does not enable indexing.
              </p>
            )}
            {key === 'publicContact' && (
              <>
                <FormField
                  id="setting-hours"
                  label="Office hours"
                  hint="One line per day/group: label | confirmed hours. At most 7 lines."
                >
                  <Textarea
                    id="setting-hours"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    rows={5}
                  />
                </FormField>
                <FormField
                  id="setting-socials"
                  label="Social links"
                  hint="One line per link: label | HTTPS URL. At most 6 lines."
                >
                  <Textarea
                    id="setting-socials"
                    value={socials}
                    onChange={(e) => setSocials(e.target.value)}
                    rows={5}
                  />
                </FormField>
              </>
            )}
            {key === 'homeContent' && (
              <div className="grid-2">
                <FormField id="setting-logo" label="Approved logo media ID">
                  <TextField
                    id="setting-logo"
                    value={text('logoAssetId')}
                    onChange={(e) => patch('logoAssetId', e.target.value)}
                  />
                </FormField>
                <FormField id="setting-hero" label="Approved home photograph media ID">
                  <TextField
                    id="setting-hero"
                    value={text('heroAssetId')}
                    onChange={(e) => patch('heroAssetId', e.target.value)}
                  />
                </FormField>
                <FormField id="setting-hero-caption" label="Home photograph caption">
                  <TextField
                    id="setting-hero-caption"
                    value={text('heroCaption')}
                    onChange={(e) => patch('heroCaption', e.target.value)}
                    maxLength={300}
                  />
                </FormField>
              </div>
            )}
            {key === 'homeContent' && (
              <FormField
                id="setting-features"
                label="Home features"
                hint="One line per approved feature: title | description. At most 3 lines."
              >
                <Textarea
                  id="setting-features"
                  value={features}
                  onChange={(e) => setFeatures(e.target.value)}
                  rows={4}
                />
              </FormField>
            )}
            <FormField id="setting-source" label="Private verification / approval reference">
              <Textarea
                id="setting-source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                maxLength={1000}
              />
            </FormField>
            <FormField id="setting-expiry" label="Verification expiry (optional ISO instant)">
              <TextField
                id="setting-expiry"
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
              />
            </FormField>
            <Button>{busy ? 'Saving…' : 'Save settings draft'}</Button>
            <div className="editor-actions">
              <Button type="button" variant="outline" onClick={() => void save('send-review')}>
                Request settings review
              </Button>
              {role === 'Admin' && (
                <>
                  <label className="consent-line">
                    <Checkbox checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />I
                    confirm genuine current institutional facts.
                  </label>
                  <Button type="button" onClick={() => void save('publish')}>
                    Approve settings
                  </Button>
                </>
              )}
              <Button type="button" variant="outline" onClick={() => void save('archive')}>
                Archive settings
              </Button>
            </div>
          </fieldset>
          <h2>Settings revisions</h2>
          <ul>
            {record.history.map((h) => (
              <li key={h.version}>
                Version {h.version} · {h.action} · {h.at} · editor {h.actorId}{' '}
                <Button
                  disabled={busy}
                  type="button"
                  variant="text"
                  onClick={() => void save('restore', h.version)}
                >
                  Recover settings version {h.version}
                </Button>
              </li>
            ))}
          </ul>
        </form>
      )}
      {message && (
        <Alert
          title={failed ? 'Settings not saved' : 'Settings save state'}
          tone={failed ? 'error' : 'success'}
        >
          <p>{message}</p>
        </Alert>
      )}
    </section>
  );
}
