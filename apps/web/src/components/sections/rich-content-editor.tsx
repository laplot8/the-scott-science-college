'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextField, Textarea, Select, FormField } from '@/components/ui/primitives';
import type { RichBlock } from '@/lib/content/rich-content';
export function RichContentEditor({
  blocks,
  onChange,
  images,
  media = [],
}: {
  blocks: RichBlock[];
  onChange: (blocks: RichBlock[]) => void;
  images: { id: string; alt: string }[];
  media?: { id: string; alt: string; kind: string }[];
}) {
  const [type, setType] = useState<RichBlock['type']>('paragraph');
  function update(index: number, block: RichBlock) {
    onChange(blocks.map((v, i) => (i === index ? block : v)));
  }
  const empty = (): RichBlock =>
    type === 'paragraph'
      ? { type, text: '', emphasis: 'none' }
      : type === 'heading'
        ? { type, text: '', level: 2 }
        : type === 'list'
          ? { type, items: [''], ordered: false }
          : type === 'quote'
            ? { type, text: '', attribution: '' }
            : type === 'link'
              ? { type, label: '', href: '' }
              : { type, assetId: '', caption: '' };
  return (
    <section className="rich-editor" aria-label="Rich article content">
      <h2>Rich article content</h2>
      <p>
        Add headings, paragraphs, lists, links or approved local media. The college must approve
        quotations and author labels as facts.
      </p>
      {blocks.map((block, i) => (
        <fieldset key={i} className="rich-block-editor">
          <legend>
            {i + 1}. {block.type}
          </legend>
          {'text' in block && (
            <FormField id={`block-text-${i}`} label={`Block ${i + 1} text`}>
              <Textarea
                id={`block-text-${i}`}
                value={block.text}
                rows={4}
                maxLength={3000}
                onChange={(e) => update(i, { ...block, text: e.target.value })}
              />
            </FormField>
          )}
          {block.type === 'paragraph' && (
            <FormField id={`block-emphasis-${i}`} label={`Block ${i + 1} emphasis`}>
              <Select
                id={`block-emphasis-${i}`}
                value={block.emphasis}
                onChange={(e) =>
                  update(i, { ...block, emphasis: e.target.value as 'none' | 'strong' | 'em' })
                }
              >
                <option value="none">Normal</option>
                <option value="strong">Strong emphasis</option>
                <option value="em">Emphasis</option>
              </Select>
            </FormField>
          )}
          {block.type === 'heading' && (
            <FormField id={`block-level-${i}`} label={`Block ${i + 1} heading level`}>
              <Select
                id={`block-level-${i}`}
                value={block.level}
                onChange={(e) => update(i, { ...block, level: Number(e.target.value) as 2 | 3 })}
              >
                <option value="2">Section heading</option>
                <option value="3">Subheading</option>
              </Select>
            </FormField>
          )}
          {block.type === 'list' && (
            <>
              <FormField
                id={`block-list-${i}`}
                label={`Block ${i + 1} list items`}
                hint="One item per line."
              >
                <Textarea
                  id={`block-list-${i}`}
                  value={block.items.join('\n')}
                  onChange={(e) => update(i, { ...block, items: e.target.value.split('\n') })}
                  aria-describedby={`block-list-${i}-hint`}
                />
              </FormField>
              <label>
                <input
                  type="checkbox"
                  checked={block.ordered}
                  onChange={(e) => update(i, { ...block, ordered: e.target.checked })}
                />{' '}
                Numbered list
              </label>
            </>
          )}
          {block.type === 'quote' && (
            <FormField id={`block-attribution-${i}`} label={`Block ${i + 1} quotation attribution`}>
              <TextField
                id={`block-attribution-${i}`}
                value={block.attribution}
                maxLength={160}
                onChange={(e) => update(i, { ...block, attribution: e.target.value })}
              />
            </FormField>
          )}
          {block.type === 'link' && (
            <>
              <FormField id={`block-label-${i}`} label={`Block ${i + 1} link label`}>
                <TextField
                  id={`block-label-${i}`}
                  value={block.label}
                  maxLength={160}
                  onChange={(e) => update(i, { ...block, label: e.target.value })}
                />
              </FormField>
              <FormField id={`block-url-${i}`} label={`Block ${i + 1} link URL`}>
                <TextField
                  id={`block-url-${i}`}
                  value={block.href}
                  maxLength={1000}
                  onChange={(e) => update(i, { ...block, href: e.target.value })}
                />
              </FormField>
            </>
          )}
          {(block.type === 'image' || block.type === 'video') && (
            <>
              <FormField id={`block-asset-${i}`} label={`Block ${i + 1} approved ${block.type}`}>
                <Select
                  id={`block-asset-${i}`}
                  value={block.assetId}
                  onChange={(e) => update(i, { ...block, assetId: e.target.value })}
                >
                  <option value="">Choose approved media</option>
                  {(block.type === 'image' ? images : media.filter((v) => v.kind === 'video')).map(
                    (v) => (
                      <option key={v.id} value={v.id}>
                        {v.alt}
                      </option>
                    ),
                  )}
                </Select>
              </FormField>
              <FormField id={`block-caption-${i}`} label={`Block ${i + 1} media caption`}>
                <TextField
                  id={`block-caption-${i}`}
                  value={block.caption}
                  maxLength={300}
                  onChange={(e) => update(i, { ...block, caption: e.target.value })}
                />
              </FormField>
            </>
          )}
          {block.type === 'video' && (
            <FormField id={`block-captions-${i}`} label={`Block ${i + 1} approved captions`}>
              <Select
                id={`block-captions-${i}`}
                value={block.captionAssetId ?? ''}
                onChange={(e) =>
                  update(i, { ...block, captionAssetId: e.target.value || undefined })
                }
              >
                <option value="">No captions (silent video only)</option>
                {media
                  .filter((v) => v.kind === 'captions')
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.alt}
                    </option>
                  ))}
              </Select>
            </FormField>
          )}
          <div className="editor-actions">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={i === 0}
              onClick={() => {
                const next = [...blocks];
                [next[i - 1], next[i]] = [next[i], next[i - 1]];
                onChange(next);
              }}
            >
              Move up
            </Button>
            <Button
              type="button"
              size="sm"
              variant="text"
              onClick={() => onChange(blocks.filter((_, n) => n !== i))}
            >
              Remove block
            </Button>
          </div>
        </fieldset>
      ))}
      <div className="editor-actions">
        <label htmlFor="new-block-type">New block type</label>
        <Select
          id="new-block-type"
          value={type}
          onChange={(e) => setType(e.target.value as RichBlock['type'])}
        >
          {['paragraph', 'heading', 'list', 'quote', 'link', 'image', 'video'].map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </Select>
        <Button
          type="button"
          variant="secondary"
          disabled={blocks.length >= 60}
          onClick={() => onChange([...blocks, empty()])}
        >
          Add content block
        </Button>
      </div>
    </section>
  );
}
