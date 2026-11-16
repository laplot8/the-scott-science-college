'use client';
import { clientFetch } from '@/lib/client-request';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Briefcase, Download } from 'lucide-react';

type Summary = { reference: string; vacancyTitle: string; createdAt: string };
type Detail = Summary & {
  name: string;
  email: string;
  phone: string;
  summary: string;
  message: string;
};

export function RecruitmentDesk() {
  const [rows, setRows] = useState<Summary[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let ignore = false;
    clientFetch('/api/editor/recruitment')
      .then((res) => res.json())
      .then((result) => {
        if (!ignore && result.success) {
          setRows(result.data);
        }
      })
      .catch((error) => {
        if (ignore) return;
        setError(error instanceof Error ? error.message : 'Could not load records. Please retry.');
      });
    return () => {
      ignore = true;
    };
  }, []);

  async function load(reference = '') {
    setBusy(true);
    setError('');
    try {
      const response = await clientFetch(
        `/api/editor/recruitment?reference=${encodeURIComponent(reference)}`,
      );
      const result = await response.json();
      if (!result.success) {
        setError(result.error.message);
        return;
      }
      if (reference) setDetail(result.data);
      else setRows(result.data);
    } catch {
      setError('Service unavailable. Retry to load applications.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="private-desk" style={{ maxWidth: 1100, margin: '0 auto' }}>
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
            <Briefcase size={20} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--studio-navy)' }}>
              Faculty & Staff Recruitment Applications
            </h2>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--studio-text-subtle)' }}>
              Review candidate CVs, cover notes, qualifications, and employment histories.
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
          Confidential recruitment records. Every detail view and CV download is audited. Latest 50
          applications are shown.
        </p>

        <Button disabled={busy} onClick={() => void load()}>
          Load applications
        </Button>
      </div>

      {error && (
        <div style={{ marginBottom: 20 }}>
          <Alert title="Unable to load" tone="error">
            <p>{error}</p>
          </Alert>
        </div>
      )}

      {rows.length > 0 && (
        <div className="studio-card" style={{ padding: 20, marginBottom: 24 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '1rem', color: 'var(--studio-navy)' }}>
            Applications ({rows.length})
          </h3>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {rows.map((row) => (
              <li
                key={row.reference}
                style={{
                  borderBottom: '1px solid var(--studio-border)',
                  padding: '8px 0',
                }}
              >
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => void load(row.reference)}
                  style={{
                    textAlign: 'left',
                    width: '100%',
                    justifyContent: 'flex-start',
                    fontSize: '0.88rem',
                    color:
                      detail?.reference === row.reference
                        ? 'var(--studio-blue)'
                        : 'var(--studio-navy)',
                    fontWeight: detail?.reference === row.reference ? 600 : 400,
                  }}
                >
                  {row.vacancyTitle} · {row.reference}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {detail && (
        <article className="card studio-card" style={{ padding: 24 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 16,
              paddingBottom: 12,
              borderBottom: '1px solid var(--studio-border)',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--studio-navy)' }}>
                {detail.vacancyTitle}
              </h2>
              <p
                style={{
                  margin: '2px 0 0',
                  fontSize: '0.82rem',
                  color: 'var(--studio-text-subtle)',
                }}
              >
                {detail.reference}
              </p>
            </div>
            <a
              href={`/api/editor/recruitment/resume?reference=${encodeURIComponent(detail.reference)}`}
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 14px',
                borderRadius: 6,
                background: 'var(--studio-navy)',
                color: '#fff',
                fontSize: '0.84rem',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              <Download size={14} />
              Download private resume
            </a>
          </div>

          <dl
            style={{
              display: 'grid',
              gridTemplateColumns: '120px 1fr',
              gap: '8px 16px',
              fontSize: '0.86rem',
              margin: '0 0 16px',
              background: '#f8fafc',
              padding: 16,
              borderRadius: 8,
            }}
          >
            <dt style={{ fontWeight: 600, color: 'var(--studio-text-muted)' }}>Name</dt>
            <dd style={{ margin: 0 }}>{detail.name}</dd>
            <dt style={{ fontWeight: 600, color: 'var(--studio-text-muted)' }}>Email</dt>
            <dd style={{ margin: 0 }}>{detail.email}</dd>
            <dt style={{ fontWeight: 600, color: 'var(--studio-text-muted)' }}>Phone</dt>
            <dd style={{ margin: 0 }}>{detail.phone}</dd>
          </dl>

          <h3 style={{ fontSize: '0.94rem', color: 'var(--studio-navy)', margin: '16px 0 8px' }}>
            Qualifications and experience
          </h3>
          <p
            className="preserve-lines"
            style={{
              background: '#fff',
              border: '1px solid var(--studio-border)',
              borderRadius: 8,
              padding: 14,
              fontSize: '0.88rem',
              lineHeight: 1.5,
              marginBottom: 16,
            }}
          >
            {detail.summary}
          </p>

          <h3 style={{ fontSize: '0.94rem', color: 'var(--studio-navy)', margin: '16px 0 8px' }}>
            Candidate Message
          </h3>
          <p
            className="preserve-lines"
            style={{
              background: '#fff',
              border: '1px solid var(--studio-border)',
              borderRadius: 8,
              padding: 14,
              fontSize: '0.88rem',
              lineHeight: 1.5,
            }}
          >
            {detail.message}
          </p>
        </article>
      )}
    </section>
  );
}
