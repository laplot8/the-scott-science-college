'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Search, X, Check, Image as ImageIcon, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface ImageAsset {
  id: string;
  alt: string;
}

interface MediaPickerModalProps {
  images: ImageAsset[];
  selectedId: string;
  onSelect: (id: string, alt: string) => void;
  label?: string;
  hint?: string;
  name?: string; // Form input name for standard submission
}

export function MediaPickerModal({
  images,
  selectedId,
  onSelect,
  label = 'Featured / Cover Image',
  hint = 'Select an approved institutional image with verified rights and alt text.',
  name,
}: MediaPickerModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  const openPicker = () => {
    openerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSearch('');
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const controls = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'input:not(:disabled),button:not(:disabled),a[href]',
        ),
      ).filter((node) => node.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      openerRef.current?.focus();
    };
  }, [isOpen]);

  const selectedImage = images.find((img) => img.id === selectedId);

  const filteredImages = images.filter((img) =>
    img.alt.toLowerCase().includes(search.toLowerCase().trim()),
  );

  return (
    <div className="studio-field-group">
      <label className="studio-field-label">{label}</label>
      {hint && <span className="studio-field-hint">{hint}</span>}

      {/* Hidden input for native Form submission */}
      {name && <input type="hidden" name={name} value={selectedId} />}

      {selectedImage ? (
        <div
          style={{
            border: '1px solid var(--studio-border)',
            borderRadius: 8,
            padding: 12,
            background: '#fff',
            display: 'flex',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <div
            style={{
              width: 80,
              height: 60,
              position: 'relative',
              borderRadius: 6,
              overflow: 'hidden',
              background: '#f1f5f9',
              flexShrink: 0,
            }}
          >
            <Image
              src={`/api/media/${selectedImage.id}/optimized?w=128&q=75`}
              alt={selectedImage.alt}
              width={80}
              height={60}
              unoptimized
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <p
              style={{
                margin: 0,
                fontWeight: 600,
                fontSize: '0.88rem',
                color: 'var(--studio-navy)',
              }}
            >
              {selectedImage.alt}
            </p>
            <span style={{ fontSize: '0.74rem', color: 'var(--studio-text-subtle)' }}>
              ID: {selectedImage.id.slice(0, 10)}…
            </span>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <Button type="button" variant="outline" size="sm" onClick={openPicker}>
              Change
            </Button>
            <Button
              type="button"
              variant="text"
              size="sm"
              onClick={() => onSelect('', '')}
              aria-label="Remove selected image"
              style={{ color: 'var(--studio-error)' }}
            >
              <Trash2 size={16} />
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={openPicker}
          className="studio-media-selector"
          aria-label="Choose an approved image from library"
          aria-haspopup="dialog"
          style={{ width: '100%' }}
        >
          <ImageIcon size={28} style={{ color: 'var(--studio-blue)', margin: '0 auto 8px' }} />
          <p
            style={{ margin: 0, fontWeight: 600, fontSize: '0.88rem', color: 'var(--studio-navy)' }}
          >
            Choose Approved Image
          </p>
          <span style={{ fontSize: '0.76rem', color: 'var(--studio-text-subtle)' }}>
            {images.length} approved photographs available in library
          </span>
        </button>
      )}

      {/* Modal Dialog */}
      {isOpen && (
        <div className="studio-modal-backdrop" onClick={() => setIsOpen(false)}>
          <div
            ref={dialogRef}
            className="studio-modal-content"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="media-picker-title"
          >
            <div className="studio-modal-header">
              <h3 id="media-picker-title">Approved Media Library</h3>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
                aria-label="Close dialog"
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '12px 24px', borderBottom: '1px solid var(--studio-border)' }}>
              <div className="studio-search-bar" style={{ maxWidth: '100%' }}>
                <Search size={16} className="studio-search-icon" />
                <input
                  type="text"
                  className="studio-search-input"
                  placeholder="Search photographs by description or keyword..."
                  aria-label="Search approved images"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  autoFocus
                />
              </div>
            </div>

            <div className="studio-modal-body">
              {filteredImages.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '36px 0',
                    color: 'var(--studio-text-muted)',
                  }}
                >
                  <ImageIcon
                    size={36}
                    style={{ color: 'var(--studio-text-subtle)', margin: '0 auto 8px' }}
                  />
                  <p style={{ margin: 0 }}>No approved photographs match your search.</p>
                </div>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                    gap: 14,
                  }}
                >
                  {filteredImages.map((img) => {
                    const isSelected = img.id === selectedId;
                    return (
                      <button
                        type="button"
                        key={img.id}
                        className="studio-media-option"
                        aria-pressed={isSelected}
                        aria-label={`Choose image: ${img.alt}`}
                        onClick={() => {
                          onSelect(img.id, img.alt);
                          setIsOpen(false);
                        }}
                        style={{
                          border: isSelected
                            ? '2px solid var(--studio-blue)'
                            : '1px solid var(--studio-border)',
                          borderRadius: 8,
                          overflow: 'hidden',
                          cursor: 'pointer',
                          background: '#fff',
                          boxShadow: isSelected ? '0 0 0 3px rgba(23,107,157,0.2)' : 'none',
                          position: 'relative',
                          transition: 'all 120ms ease',
                        }}
                      >
                        <div style={{ height: 110, position: 'relative', background: '#f1f5f9' }}>
                          <Image
                            src={`/api/media/${img.id}/optimized?w=256&q=75`}
                            alt={img.alt}
                            width={256}
                            height={110}
                            unoptimized
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            loading="lazy"
                          />
                          {isSelected && (
                            <div
                              style={{
                                position: 'absolute',
                                top: 6,
                                right: 6,
                                background: 'var(--studio-blue)',
                                color: '#fff',
                                borderRadius: '50%',
                                width: 22,
                                height: 22,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Check size={14} />
                            </div>
                          )}
                        </div>
                        <div style={{ padding: '8px 10px' }}>
                          <p
                            style={{
                              margin: 0,
                              fontSize: '0.8rem',
                              fontWeight: 500,
                              color: 'var(--studio-navy)',
                              lineHeight: 1.3,
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                            }}
                          >
                            {img.alt}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="studio-modal-footer">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
