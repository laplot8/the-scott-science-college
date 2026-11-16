'use client';

import { useState, useRef, type ChangeEvent, type FormEvent } from 'react';
import { useToast } from './toast-provider';
import type { ValidatedStudentRow, GeneratedStudentCredential } from '@/server/registry/bulk';

interface BulkValidationResponse {
  ok: boolean;
  data: {
    total: number;
    validCount: number;
    invalidCount: number;
    rows: ValidatedStudentRow[];
  };
}

interface BulkCommitResponse {
  ok: boolean;
  data: {
    importedCount: number;
    credentials: GeneratedStudentCredential[];
  };
}

export function BulkStudentIngestion({ csrf }: { csrf?: string }) {
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [validationResult, setValidationResult] = useState<BulkValidationResponse['data'] | null>(
    null,
  );
  const [commitResult, setCommitResult] = useState<BulkCommitResponse['data'] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const notify = useToast();

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvText(text);
      setValidationResult(null);
      setCommitResult(null);
    };
    reader.readAsText(file);
  };

  const handleValidate = async (e: FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) {
      notify('Please select or paste CSV content first.', 'warning');
      return;
    }
    setLoading(true);
    setCommitResult(null);
    try {
      const res = await fetch('/api/registry/bulk/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrf ?? '',
        },
        body: JSON.stringify({ csv: csvText }),
      });
      const json: BulkValidationResponse = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(
          (json as unknown as { error?: { message?: string } })?.error?.message ||
            'Validation failed',
        );
      }
      setValidationResult(json.data);
      if (json.data.validCount > 0) {
        notify(`Validation complete: ${json.data.validCount} valid records found.`, 'info');
      } else {
        notify('No valid rows found in CSV. Please review the errors below.', 'error');
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to validate CSV.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    if (!validationResult || validationResult.validCount === 0) return;
    setLoading(true);
    try {
      const res = await fetch('/api/registry/bulk/commit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrf ?? '',
          'idempotency-key': `bulk-import-${Date.now()}`,
        },
        body: JSON.stringify({
          rows: validationResult.rows.filter((r) => r.isValid),
        }),
      });
      const json: BulkCommitResponse = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(
          (json as unknown as { error?: { message?: string } })?.error?.message || 'Import failed',
        );
      }
      setCommitResult(json.data);
      notify(
        `Successfully imported ${json.data.importedCount} students! Credentials generated.`,
        'success',
      );
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to commit student import.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const downloadCredentialsCsv = () => {
    if (!commitResult?.credentials) return;
    const headers = [
      'Roll Number',
      'Full Name',
      'Portal Username',
      'Temporary Password',
      'Program',
      'Section',
    ];
    const rows = commitResult.credentials.map((c) => [
      c.rollNumber,
      `"${c.fullName.replace(/"/g, '""')}"`,
      c.email,
      c.temporaryPassword,
      `"${c.program.replace(/"/g, '""')}"`,
      `"${c.section.replace(/"/g, '""')}"`,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `scott_student_credentials_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="bulk-ingestion-card"
      style={{ marginTop: '24px', borderTop: '1px solid var(--border)', paddingTop: '24px' }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px',
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: '18px', color: 'var(--ink)' }}>
            Batch Student Onboarding & Deployment
          </h3>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--muted)' }}>
            Bulk import students with automated Roll Number generation, account provisioning, and
            welcome notifications.
          </p>
        </div>
        <a
          href="/api/registry/bulk/template"
          download="scott_student_onboarding_template.csv"
          className="button secondary"
          style={{ fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          ⬇ Download Official CSV Template
        </a>
      </div>

      <form onSubmit={handleValidate}>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center', marginBottom: '12px' }}>
          <input
            type="file"
            ref={fileInputRef}
            accept=".csv,text/csv"
            onChange={handleFileUpload}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            className="button secondary"
            onClick={() => fileInputRef.current?.click()}
            style={{ fontSize: '13px' }}
          >
            📁 Choose CSV File
          </button>
          {fileName && (
            <span style={{ fontSize: '13px', color: 'var(--ink)', fontWeight: 500 }}>
              {fileName} ({csvText.split('\n').length - 1} rows detected)
            </span>
          )}
        </div>

        <div style={{ marginBottom: '12px' }}>
          <label
            style={{
              display: 'block',
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--muted)',
              marginBottom: '4px',
            }}
          >
            Or paste CSV content directly:
          </label>
          <textarea
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setValidationResult(null);
              setCommitResult(null);
            }}
            rows={5}
            placeholder="full_name,guardian_name,gender,date_of_birth,program,grade,section,shift,personal_email&#10;Muhammad Ali,Tariq Mehmood,Male,2008-05-12,FSc Pre-Medical,11th Grade,Section A,Morning,ali@example.test"
            style={{
              width: '100%',
              fontFamily: 'monospace',
              fontSize: '12px',
              padding: '10px',
              borderRadius: '6px',
              border: '1px solid var(--border)',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button type="submit" className="button primary" disabled={loading || !csvText.trim()}>
            {loading ? 'Processing...' : 'Validate CSV (Dry Run)'}
          </button>
          {csvText && (
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                setCsvText('');
                setFileName('');
                setValidationResult(null);
                setCommitResult(null);
              }}
            >
              Clear
            </button>
          )}
        </div>
      </form>

      {validationResult && (
        <div
          style={{
            marginTop: '20px',
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            padding: '16px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '14px',
            }}
          >
            <div style={{ display: 'flex', gap: '12px' }}>
              <span
                className="badge"
                style={{
                  backgroundColor: '#f0fdf4',
                  color: '#166534',
                  border: '1px solid #bbf7d0',
                  padding: '4px 10px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                ✓ {validationResult.validCount} Ready to Ingest
              </span>
              {validationResult.invalidCount > 0 && (
                <span
                  className="badge"
                  style={{
                    backgroundColor: '#fef2f2',
                    color: '#991b1b',
                    border: '1px solid #fecaca',
                    padding: '4px 10px',
                    borderRadius: '12px',
                    fontSize: '12px',
                    fontWeight: 600,
                  }}
                >
                  ✕ {validationResult.invalidCount} Rejected
                </span>
              )}
            </div>

            {validationResult.validCount > 0 && !commitResult && (
              <button
                type="button"
                className="button primary"
                disabled={loading}
                onClick={handleCommit}
                style={{ backgroundColor: '#15803d', borderColor: '#15803d' }}
              >
                {loading
                  ? 'Ingesting...'
                  : `Confirm & Ingest ${validationResult.validCount} Students`}
              </button>
            )}
          </div>

          <div
            style={{
              maxHeight: '280px',
              overflowY: 'auto',
              border: '1px solid var(--border)',
              borderRadius: '6px',
            }}
          >
            <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
              <thead>
                <tr
                  style={{
                    backgroundColor: 'var(--surface-soft)',
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <th style={{ padding: '8px 12px', textAlign: 'left' }}>#</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left' }}>Full Name</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left' }}>Guardian</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left' }}>Program</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left' }}>Section</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left' }}>Validation Status</th>
                </tr>
              </thead>
              <tbody>
                {validationResult.rows.map((r) => (
                  <tr
                    key={r.rowIndex}
                    style={{
                      borderBottom: '1px solid var(--border)',
                      backgroundColor: r.isValid ? 'transparent' : '#fff5f5',
                    }}
                  >
                    <td style={{ padding: '8px 12px', color: 'var(--muted)' }}>{r.rowIndex}</td>
                    <td style={{ padding: '8px 12px', fontWeight: 500 }}>{r.fullName || '—'}</td>
                    <td style={{ padding: '8px 12px' }}>{r.guardianName || '—'}</td>
                    <td style={{ padding: '8px 12px' }}>{r.program}</td>
                    <td style={{ padding: '8px 12px' }}>{r.section}</td>
                    <td style={{ padding: '8px 12px' }}>
                      {r.isValid ? (
                        <span style={{ color: '#166534', fontWeight: 600 }}>✓ Valid</span>
                      ) : (
                        <span style={{ color: '#dc2626' }}>{r.errors.join(' ')}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {commitResult && (
        <div
          style={{
            marginTop: '20px',
            backgroundColor: '#f0fdf4',
            border: '1px solid #86efac',
            borderRadius: '8px',
            padding: '20px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
            <span style={{ fontSize: '24px' }}>🎉</span>
            <div>
              <strong style={{ fontSize: '16px', color: '#15803d' }}>
                Batch Ingestion Successfully Completed!
              </strong>
              <p style={{ margin: '2px 0 0', fontSize: '13px', color: '#166534' }}>
                {commitResult.importedCount} student accounts provisioned with official Roll Numbers
                and initial temporary passwords.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            <button type="button" className="button primary" onClick={downloadCredentialsCsv}>
              📥 Download Generated Credentials CSV
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                setCsvText('');
                setFileName('');
                setValidationResult(null);
                setCommitResult(null);
              }}
            >
              Done / Ingest Another Batch
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
