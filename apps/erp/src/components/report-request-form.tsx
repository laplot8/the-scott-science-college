'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReportRequest } from '@/server/reports/schema';
import type { reportCatalog, reportRoster } from '@/server/reports/service';
import { Feedback, Field, Save, safeForm, useHydrated } from './domain-forms';
import { useDomainView } from './use-domain-view';

type Catalog = Awaited<ReturnType<typeof reportCatalog>> | Awaited<ReturnType<typeof reportRoster>>;
type Choice = { id: string; label: string };
const empty = { id: '', label: '' };

export function ReportSourcePicker({
  label,
  path,
  value,
  onChange,
  enabled = true,
  required = false,
}: {
  label: string;
  path: string;
  value: Choice;
  onChange: (choice: Choice) => void;
  enabled?: boolean;
  required?: boolean;
}) {
  const [search, setSearch] = useState(''),
    [term, setTerm] = useState(''),
    [page, setPage] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => {
      setTerm(search.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);
  const view = useDomainView<Catalog>(
    'reports',
    `${path}&search=${encodeURIComponent(term)}&page=${page}`,
    enabled,
  );
  const rows = enabled && !view.loading ? (view.data?.rows ?? []) : [];
  const name = label.toLowerCase();
  return (
    <fieldset className="office-picker" disabled={!enabled}>
      <legend>{label}</legend>
      <div className="office-filters">
        <Field name={`${name}-search`} label={`Search ${name}`}>
          <input
            type="search"
            maxLength={80}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Field>
        <Field name={name} label={label}>
          <select
            name={name}
            required={required}
            disabled={view.loading || !!view.error}
            value={value.id}
            onChange={(event) => {
              const row = rows.find(({ id }) => id === event.target.value);
              onChange(row ? { id: row.id, label: `${row.name} · ${row.code}` } : empty);
            }}
          >
            <option value="">{required ? `Choose ${name}` : `All permitted ${name}s`}</option>
            {value.id && !rows.some((r) => r.id === value.id) && (
              <option value={value.id}>{value.label || `Previously selected ${name}`}</option>
            )}
            {rows.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} · {r.code}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {view.loading && <p role="status">Loading {name} choices…</p>}
      {view.error && enabled && !view.loading && (
        <div className="office-actions">
          <Feedback error={view.error} message="" />
          <button type="button" className="secondary" onClick={view.reload}>
            Reload choices
          </button>
        </div>
      )}
      {view.data && enabled && !view.loading && (
        <p role="status" className="office-meta">
          {view.data.total
            ? `${view.data.total} matches${page > 1 ? ` · Page ${page}` : ''}`
            : `No matching ${name} choices.`}
        </p>
      )}
      {(page > 1 || view.data?.hasNext) && (
        <div className="office-actions">
          <button
            type="button"
            className="secondary"
            disabled={page <= 1 || view.loading}
            onClick={() => setPage(page - 1)}
          >
            Previous {name} page
          </button>
          <button
            type="button"
            className="secondary"
            disabled={!view.data?.hasNext || view.loading}
            onClick={() => setPage(page + 1)}
          >
            Next {name} page
          </button>
        </div>
      )}
    </fieldset>
  );
}

const maximumEnd = (from: string) => {
  const date = new Date(`${from}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) return undefined;
  date.setUTCDate(date.getUTCDate() + 30);
  return date.toISOString().slice(0, 10);
};

export function ReportDates({
  from,
  to,
  setFrom,
  setTo,
  prefix = 'Report',
}: {
  from: string;
  to: string;
  setFrom: (date: string) => void;
  setTo: (date: string) => void;
  prefix?: string;
}) {
  return (
    <div className="office-filters">
      <Field name="from" label={`${prefix} from local date`}>
        <input
          type="date"
          name="from"
          required
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
      </Field>
      <Field name="to" label={`${prefix} through local date (inclusive)`}>
        <input
          type="date"
          name="to"
          required
          min={from || undefined}
          max={maximumEnd(from)}
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </Field>
    </div>
  );
}

export function ReportRequestForm({
  kind,
  title,
  fullClass,
  maxStudents,
  initial,
  busy,
  error,
  request,
}: {
  kind: ReportRequest['kind'];
  title: string;
  fullClass: boolean;
  maxStudents: number;
  initial: { from: string; to: string; sectionId: string; subjectId: string };
  busy: boolean;
  error: string;
  request: (input: ReportRequest) => Promise<void>;
}) {
  const [from, setFrom] = useState(initial.from),
    [to, setTo] = useState(initial.to),
    [section, setSection] = useState<Choice>({ id: initial.sectionId, label: '' }),
    [subject, setSubject] = useState<Choice>({ id: initial.subjectId, label: '' }),
    [student, setStudent] = useState<Choice>(empty),
    [language, setLanguage] = useState<ReportRequest['language']>('bilingual'),
    [review, setReview] = useState(false);
  const hydrated = useHydrated();
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const scopeHeading = useRef<HTMLHeadingElement>(null);
  const datesReady = !!from && !!to && to >= from && to <= (maximumEnd(from) ?? '');
  const scopeReady = datesReady && !!section.id && (!!subject.id || fullClass);
  const individual = kind === 'StudentPTM';
  const ready = scopeReady && (!individual || !!student.id);
  const rosterQuery = new URLSearchParams({
    sectionId: section.id,
    from,
    to,
    ...(subject.id ? { subjectId: subject.id } : {}),
  });
  return (
    <>
      <form
        className="office-form"
        hidden={review}
        {...safeForm}
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready) return;
          const choiceLabel = (name: string) => {
            const select = e.currentTarget.elements.namedItem(name);
            return select instanceof HTMLSelectElement
              ? select.selectedOptions[0]?.textContent
              : null;
          };
          const sectionLabel = choiceLabel('section');
          const subjectLabel = choiceLabel('subject');
          if (!section.label && sectionLabel) setSection({ ...section, label: sectionLabel });
          if (subject.id && !subject.label && subjectLabel)
            setSubject({ ...subject, label: subjectLabel });
          setReview(true);
          requestAnimationFrame(() => reviewHeading.current?.focus());
        }}
      >
        <h3 ref={scopeHeading} tabIndex={-1}>
          Choose the report scope
        </h3>
        <p>Choose up to 31 dates in the college time zone.</p>
        <ReportDates
          from={from}
          to={to}
          setFrom={(date) => {
            setFrom(date);
            setStudent(empty);
          }}
          setTo={(date) => {
            setTo(date);
            setStudent(empty);
          }}
        />
        <ReportSourcePicker
          label="Section"
          path="catalog?kind=GradeSection"
          value={section}
          required
          onChange={(choice) => {
            setSection(choice);
            setSubject(empty);
            setStudent(empty);
          }}
        />
        <ReportSourcePicker
          label="Subject"
          path="catalog?kind=Subject"
          value={subject}
          required={!fullClass}
          onChange={(choice) => {
            setSubject(choice);
            setStudent(empty);
          }}
        />
        {individual &&
          (scopeReady ? (
            <ReportSourcePicker
              key={rosterQuery.toString()}
              label="Student"
              path={`roster?${rosterQuery}`}
              value={student}
              required
              onChange={setStudent}
            />
          ) : (
            <p>Choose dates and the class scope to find a student.</p>
          ))}
        <Field name="language" label="Report labels">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value === 'en' ? 'en' : 'bilingual')}
          >
            <option value="bilingual">English and Urdu</option>
            <option value="en">English</option>
          </select>
        </Field>
        <button type="submit" disabled={!hydrated || !ready || busy}>
          Review report scope
        </button>
      </form>
      {review && (
        <form
          className="office-form"
          {...safeForm}
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready || busy) return;
            void request({
              kind,
              sectionId: section.id,
              from,
              to,
              language,
              ...(subject.id ? { subjectId: subject.id } : {}),
              ...(individual ? { studentId: student.id } : {}),
            });
          }}
        >
          <h3 ref={reviewHeading} tabIndex={-1}>
            Review your report
          </h3>
          <dl className="office-facts">
            <div>
              <dt>Template</dt>
              <dd>{title}</dd>
            </div>
            <div>
              <dt>Dates (inclusive)</dt>
              <dd>
                <time dateTime={from}>{from}</time> to <time dateTime={to}>{to}</time>
              </dd>
            </div>
            <div>
              <dt>Section</dt>
              <dd>{section.label || 'Previously selected section'}</dd>
            </div>
            <div>
              <dt>Subject</dt>
              <dd>
                {subject.label ||
                  (subject.id ? 'Previously selected subject' : 'All permitted subjects')}
              </dd>
            </div>
            {individual && (
              <div>
                <dt>Student</dt>
                <dd>{student.label}</dd>
              </div>
            )}
            <div>
              <dt>Labels</dt>
              <dd>{language === 'en' ? 'English' : 'English and Urdu'}</dd>
            </div>
          </dl>
          {!individual && (
            <p>Class jobs include up to {maxStudents} eligible students from this scope.</p>
          )}
          <Feedback error={error} message="" />
          <div className="office-actions">
            <Save busy={busy}>Generate report</Save>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => {
                setReview(false);
                requestAnimationFrame(() => scopeHeading.current?.focus());
              }}
            >
              Edit scope
            </button>
          </div>
        </form>
      )}
    </>
  );
}
