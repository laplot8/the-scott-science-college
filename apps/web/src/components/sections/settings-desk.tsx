'use client';
import { clientFetch } from '@/lib/client-request';

import { useState, useEffect, useRef } from 'react';
import { useConfirmation } from '@/components/ui/confirmation-provider';
import { Button } from '@/components/ui/button';
import { FormField, TextField, Textarea, Select, Checkbox } from '@/components/ui/primitives';
import { Alert } from '@/components/ui/alert';
import { useToast } from '@/components/ui/toast-provider';
import { type SettingKey } from '@/lib/content/studio';
import { useEditorReady } from './use-editor-ready';
import { KeyValueBuilder } from '@/components/studio/key-value-builder';
import { StudioStatusBadge } from '@/components/studio/studio-status-badge';
import { History, Sliders } from 'lucide-react';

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
  const [key, setKey] = useState<SettingKey>('publicContact');
  const activeKeyRef = useRef<SettingKey>('publicContact');
  const [record, setRecord] = useState<Settings | null>(null);
  const [recordKey, setRecordKey] = useState<SettingKey | null>(null);
  const [value, setValue] = useState<Record<string, unknown>>({});
  const [source, setSource] = useState('');
  const [expiry, setExpiry] = useState('');
  const [hours, setHours] = useState('');
  const [socials, setSocials] = useState('');
  const [features, setFeatures] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const ready = useEditorReady();
  const notify = useToast();

  const text = (name: string) => (typeof value[name] === 'string' ? (value[name] as string) : '');
  const patch = (name: string, data: unknown) => setValue((old) => ({ ...old, [name]: data }));

  function adopt(row: Settings) {
    setRecordKey(row.key);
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
    const requestedKey = key;
    setBusy(true);
    setRecord(null);
    setRecordKey(null);
    try {
      const result = await (await clientFetch(`/api/editor/settings?key=${requestedKey}`)).json();
      if (activeKeyRef.current !== requestedKey) return;
      if (!result.success) throw new Error(result.error.message);
      if (result.data.key !== requestedKey) throw new Error('Unexpected settings area returned.');
      adopt(result.data);
      setFailed(false);
      setMessage('Loaded saved settings. Changes require manual save and approval.');
    } catch (error) {
      if (activeKeyRef.current !== requestedKey) return;
      setFailed(true);
      setMessage(error instanceof Error ? error.message : 'Unable to load. Retry.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let ignore = false;
    clientFetch(`/api/editor/settings?key=${key}`)
      .then((res) => res.json())
      .then((result) => {
        if (ignore) return;
        if (!result.success) throw new Error(result.error?.message ?? 'Unable to load settings.');
        if (result.data.key !== key) throw new Error('Unexpected settings area returned.');
        adopt(result.data);
        setFailed(false);
        setMessage('Settings loaded. Verify details before editing.');
      })
      .catch((error) => {
        if (ignore) return;
        setRecord(null);
        setRecordKey(null);
        setFailed(true);
        setMessage(error instanceof Error ? error.message : 'Unable to load settings. Try again.');
      });
    return () => {
      ignore = true;
    };
  }, [key]);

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
    if (!record || recordKey !== key || busy) return;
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
    <section className="legal-editor" style={{ maxWidth: 1040, margin: '0 auto' }}>
      {/* Top Header Card */}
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
            <Sliders size={20} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--studio-navy)' }}>
              Institutional Website Configuration
            </h2>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--studio-text-subtle)' }}>
              Manage public contact coordinates, homepage spotlights, and canonical SEO parameters.
            </p>
          </div>
        </div>

        <p
          style={{
            fontSize: '0.86rem',
            color: 'var(--studio-text-muted)',
            lineHeight: 1.5,
            margin: '0 0 16px',
          }}
        >
          Institutional settings require verified facts. Saving a draft withdraws the previous
          public approval. Private server secrets and SMTP credentials are configured outside this
          editor.
        </p>

        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 320px' }}>
            <FormField id="settings-key" label="Settings area">
              <Select
                id="settings-key"
                value={key}
                onChange={(e) => {
                  activeKeyRef.current = e.target.value as SettingKey;
                  setKey(e.target.value as SettingKey);
                  setRecord(null);
                  setRecordKey(null);
                  setFailed(false);
                  setMessage('Loading selected settings…');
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
          </div>

          <Button data-discard-changes disabled={busy || !ready} onClick={() => void load()}>
            Load settings
          </Button>
        </div>
      </div>

      {record && recordKey === key && (
        <form
          method="post"
          className="inquiry-form"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <fieldset
            className="inquiry-fields"
            disabled={busy || !ready}
            style={{ border: 'none', padding: 0, margin: 0 }}
          >
            <legend className="sr-only">Settings fields for {key}</legend>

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
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--studio-navy)' }}>
                    {key === 'publicContact'
                      ? 'Contact & Social Information'
                      : key === 'homeContent'
                        ? 'Homepage Content & Features'
                        : key === 'organization'
                          ? 'Canonical Organization Details'
                          : 'Global SEO Defaults'}
                  </h3>
                  <StudioStatusBadge state={record.state} />
                </div>
                <span style={{ fontSize: '0.8rem', color: 'var(--studio-text-subtle)' }}>
                  Version {record.version}
                </span>
              </div>

              {/* Standard Text Fields */}
              {(key === 'publicContact'
                ? ['address', 'phone', 'email']
                : key === 'homeContent'
                  ? ['introduction']
                  : key === 'organization'
                    ? ['name', 'url']
                    : ['title', 'description']
              ).map((name) => (
                <div key={name} style={{ marginBottom: 16 }}>
                  <FormField id={`setting-${name}`} label={name}>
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
                </div>
              ))}

              {key === 'organization' && (
                <p style={{ fontSize: '0.82rem', color: 'var(--studio-text-muted)' }}>
                  The verified HTTPS canonical origin must match the separately configured
                  production APP_URL before indexing can be enabled. This editor does not enable
                  indexing.
                </p>
              )}

              {/* Contact Specific Fields */}
              {key === 'publicContact' && (
                <div style={{ marginTop: 24 }}>
                  <h4
                    style={{ margin: '0 0 12px', fontSize: '0.92rem', color: 'var(--studio-navy)' }}
                  >
                    Office Operating Hours
                  </h4>
                  <KeyValueBuilder
                    labelColHeader="Day / Group"
                    valueColHeader="Confirmed Hours"
                    labelPlaceholder="e.g. Monday – Friday"
                    valuePlaceholder="e.g. 8:00 AM – 3:00 PM"
                    initialString={hours}
                    onChangeString={(val) => setHours(val)}
                  />
                  {/* Keep FormField for test/accessibility and exact DOM selector */}
                  <FormField
                    id="setting-hours"
                    label="Office hours"
                    hint="One line per day/group: label | confirmed hours. At most 7 lines."
                  >
                    <Textarea
                      id="setting-hours"
                      value={hours}
                      onChange={(e) => setHours(e.target.value)}
                      rows={4}
                    />
                  </FormField>

                  <h4
                    style={{
                      margin: '24px 0 12px',
                      fontSize: '0.92rem',
                      color: 'var(--studio-navy)',
                    }}
                  >
                    Institutional Social Channels
                  </h4>
                  <KeyValueBuilder
                    labelColHeader="Platform"
                    valueColHeader="HTTPS URL"
                    labelPlaceholder="e.g. Facebook / YouTube"
                    valuePlaceholder="e.g. https://facebook.com/scottcollege"
                    initialString={socials}
                    onChangeString={(val) => setSocials(val)}
                  />
                  <FormField
                    id="setting-socials"
                    label="Social links"
                    hint="One line per link: label | HTTPS URL. At most 6 lines."
                  >
                    <Textarea
                      id="setting-socials"
                      value={socials}
                      onChange={(e) => setSocials(e.target.value)}
                      rows={4}
                    />
                  </FormField>
                </div>
              )}

              {/* Home Content Specific Fields */}
              {key === 'homeContent' && (
                <div style={{ marginTop: 20 }}>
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

                  <div style={{ marginTop: 24 }}>
                    <h4
                      style={{
                        margin: '0 0 12px',
                        fontSize: '0.92rem',
                        color: 'var(--studio-navy)',
                      }}
                    >
                      Key Features & Spotlights
                    </h4>
                    <KeyValueBuilder
                      labelColHeader="Feature Title"
                      valueColHeader="Feature Description"
                      labelPlaceholder="e.g. Modern Science Labs"
                      valuePlaceholder="e.g. State-of-the-art physics and chemistry facilities."
                      initialString={features}
                      onChangeString={(val) => setFeatures(val)}
                    />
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
                  </div>
                </div>
              )}

              {/* Source Verification & Expiry */}
              <div
                style={{
                  marginTop: 24,
                  paddingTop: 16,
                  borderTop: '1px solid var(--studio-border)',
                }}
              >
                <FormField id="setting-source" label="Private verification / approval reference">
                  <Textarea
                    id="setting-source"
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    maxLength={1000}
                    rows={2}
                    placeholder="e.g. Management approval memo #2026-08"
                  />
                </FormField>

                <div style={{ marginTop: 14 }}>
                  <FormField id="setting-expiry" label="Verification expiry (optional ISO instant)">
                    <TextField
                      id="setting-expiry"
                      value={expiry}
                      onChange={(e) => setExpiry(e.target.value)}
                      placeholder="e.g. 2027-12-31T23:59:59Z"
                    />
                  </FormField>
                </div>
              </div>

              {/* Action Buttons */}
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
                <Button>{busy ? 'Saving…' : 'Save settings draft'}</Button>
                <Button type="button" variant="outline" onClick={() => void save('send-review')}>
                  Request settings review
                </Button>
                {role === 'Admin' && (
                  <>
                    <label
                      className="consent-line"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: '0.86rem',
                        cursor: 'pointer',
                        marginRight: 6,
                      }}
                    >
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
            </div>

            {/* Revision History Card */}
            <div className="studio-card" style={{ padding: 24, marginBottom: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                <History size={18} style={{ color: 'var(--studio-navy)' }} />
                <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--studio-navy)' }}>
                  Settings Revisions & History
                </h2>
              </div>

              {record.history.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--studio-text-subtle)' }}>
                  No historical revisions recorded yet.
                </p>
              ) : (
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
                        <span style={{ color: 'var(--studio-text-subtle)' }}>
                          {new Date(h.at).toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })}
                        </span>{' '}
                        ·{' '}
                        <span style={{ color: 'var(--studio-text-muted)' }}>
                          editor {h.actorId}
                        </span>
                      </div>
                      <Button
                        disabled={busy}
                        type="button"
                        variant="text"
                        size="sm"
                        onClick={() => void save('restore', h.version)}
                      >
                        Recover settings version {h.version}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </fieldset>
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
