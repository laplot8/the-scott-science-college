'use client';

import { useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { TextField } from '@/components/ui/primitives';

interface AutoSlugFieldProps {
  id?: string;
  name?: string;
  defaultValue?: string;
  titleValue?: string;
  label?: string;
  hint?: string;
  required?: boolean;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '') // remove special characters
    .replace(/[\s_-]+/g, '-') // convert spaces and underscores to single hyphen
    .replace(/^-+|-+$/g, ''); // remove leading/trailing hyphens
}

export function AutoSlugField({
  id = 'slug',
  name = 'slug',
  defaultValue = '',
  titleValue = '',
  required = true,
}: AutoSlugFieldProps) {
  const [slug, setSlug] = useState(defaultValue);
  const [isLocked, setIsLocked] = useState(!defaultValue); // lock if new, unlock if editing existing
  const [prevTitle, setPrevTitle] = useState(titleValue);
  const [prevDefault, setPrevDefault] = useState(defaultValue);

  if (defaultValue !== prevDefault) {
    setPrevDefault(defaultValue);
    setSlug(defaultValue);
    setIsLocked(!defaultValue);
  }

  if (isLocked && titleValue !== prevTitle) {
    setPrevTitle(titleValue);
    if (titleValue) {
      setSlug(slugify(titleValue));
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ flex: 1 }}>
          <TextField
            id={id}
            name={name}
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setIsLocked(false);
            }}
            required={required}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={160}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            if (!isLocked) {
              setSlug(slugify(titleValue));
              setIsLocked(true);
            } else {
              setIsLocked(false);
            }
          }}
          className="studio-filter-tab"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '8px 10px',
            border: '1px solid var(--studio-border)',
            background: isLocked ? 'var(--studio-bg)' : '#fff',
            borderRadius: 6,
          }}
          title={isLocked ? 'Click to manually edit URL slug' : 'Click to auto-generate from title'}
        >
          {isLocked ? <Lock size={14} /> : <Unlock size={14} />}
          <span>{isLocked ? 'Auto' : 'Custom'}</span>
        </button>
      </div>
      <span className="studio-field-hint">
        Lowercase letters, numbers, and hyphens only (e.g. <code>campus-events-2026</code>).
      </span>
    </div>
  );
}
