'use client';
import { clientFetch } from '@/lib/client-request';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
type Summary = { reference: string; vacancyTitle: string; createdAt: string };
type Detail = Summary & {
  name: string;
  email: string;
  phone: string;
  summary: string;
  message: string;
};
export function RecruitmentDesk() {
  const [rows, setRows] = useState<Summary[]>([]),
    [detail, setDetail] = useState<Detail | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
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
    <section className="private-desk">
      <p>
        Confidential recruitment records. Every detail view and CV download is audited. Latest 50
        applications are shown.
      </p>
      <Button disabled={busy} onClick={() => void load()}>
        Load applications
      </Button>
      {error && (
        <Alert title="Unable to load" tone="error">
          <p>{error}</p>
        </Alert>
      )}
      <ul>
        {rows.map((row) => (
          <li key={row.reference}>
            <Button variant="outline" disabled={busy} onClick={() => void load(row.reference)}>
              {row.vacancyTitle} · {row.reference}
            </Button>
          </li>
        ))}
      </ul>
      {detail && (
        <article className="card">
          <h2>{detail.vacancyTitle}</h2>
          <p>{detail.reference}</p>
          <dl>
            <dt>Name</dt>
            <dd>{detail.name}</dd>
            <dt>Email</dt>
            <dd>{detail.email}</dd>
            <dt>Phone</dt>
            <dd>{detail.phone}</dd>
          </dl>
          <h3>Qualifications and experience</h3>
          <p className="preserve-lines">{detail.summary}</p>
          <p className="preserve-lines">{detail.message}</p>
          <a
            href={`/api/editor/recruitment/resume?reference=${encodeURIComponent(detail.reference)}`}
          >
            Download private resume
          </a>
        </article>
      )}
    </section>
  );
}
