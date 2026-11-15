'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface KeyValueItem {
  key: string;
  value: string;
}

interface KeyValueBuilderProps {
  labelColHeader?: string;
  valueColHeader?: string;
  labelPlaceholder?: string;
  valuePlaceholder?: string;
  initialString?: string; // pipe-delimited multiline string
  onChangeString: (value: string) => void;
}

export function KeyValueBuilder({
  labelColHeader = 'Label / Key',
  valueColHeader = 'Value / Information',
  labelPlaceholder = 'e.g. Monday – Friday',
  valuePlaceholder = 'e.g. 8:00 AM – 3:00 PM',
  initialString = '',
  onChangeString,
}: KeyValueBuilderProps) {
  // Parse initial pipe-delimited string
  const parseLines = (input: string): KeyValueItem[] => {
    return input
      .split('\n')
      .filter((line) => line.trim())
      .map((line) => {
        const at = line.indexOf('|');
        if (at < 0) return { key: line.trim(), value: '' };
        return {
          key: line.slice(0, at).trim(),
          value: line.slice(at + 1).trim(),
        };
      });
  };

  const [items, setItems] = useState<KeyValueItem[]>(() => parseLines(initialString));
  const [prevInitial, setPrevInitial] = useState(initialString);

  if (initialString !== prevInitial) {
    setPrevInitial(initialString);
    setItems(parseLines(initialString));
  }

  // Sync to parent when items change
  const updateItems = (newItems: KeyValueItem[]) => {
    setItems(newItems);
    const serialized = newItems
      .filter((item) => item.key.trim() || item.value.trim())
      .map((item) => `${item.key.trim()} | ${item.value.trim()}`)
      .join('\n');
    onChangeString(serialized);
  };

  const handleAdd = () => {
    updateItems([...items, { key: '', value: '' }]);
  };

  const handleRemove = (index: number) => {
    updateItems(items.filter((_, i) => i !== index));
  };

  const handleChange = (index: number, field: 'key' | 'value', val: string) => {
    const updated = items.map((item, i) => (i === index ? { ...item, [field]: val } : item));
    updateItems(updated);
  };

  return (
    <div className="studio-card" style={{ padding: 16, marginBottom: 16 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 44px',
          gap: 10,
          fontWeight: 600,
          fontSize: '0.78rem',
          color: 'var(--studio-text-muted)',
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          marginBottom: 8,
          paddingBottom: 6,
          borderBottom: '1px solid var(--studio-border)',
        }}
      >
        <span>{labelColHeader}</span>
        <span>{valueColHeader}</span>
        <span></span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {items.length === 0 ? (
          <p style={{ margin: '8px 0', fontSize: '0.84rem', color: 'var(--studio-text-subtle)' }}>
            No entries added yet. Click &ldquo;Add Entry&rdquo; below.
          </p>
        ) : (
          items.map((item, index) => (
            <div
              key={index}
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 44px',
                gap: 10,
                alignItems: 'center',
              }}
            >
              <input
                type="text"
                className="studio-input"
                aria-label={`${labelColHeader} row ${index + 1}`}
                placeholder={labelPlaceholder}
                value={item.key}
                onChange={(e) => handleChange(index, 'key', e.target.value)}
              />
              <input
                type="text"
                className="studio-input"
                aria-label={`${valueColHeader} row ${index + 1}`}
                placeholder={valuePlaceholder}
                value={item.value}
                onChange={(e) => handleChange(index, 'value', e.target.value)}
              />
              <button
                type="button"
                onClick={() => handleRemove(index)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--studio-error)',
                  cursor: 'pointer',
                  padding: 8,
                  borderRadius: 4,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title="Remove this entry"
                aria-label={`Remove row ${index + 1}`}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))
        )}
      </div>

      <div style={{ marginTop: 12 }}>
        <Button type="button" variant="outline" size="sm" onClick={handleAdd}>
          <Plus size={14} style={{ marginRight: 6 }} />
          <span>Add Entry</span>
        </Button>
      </div>
    </div>
  );
}
