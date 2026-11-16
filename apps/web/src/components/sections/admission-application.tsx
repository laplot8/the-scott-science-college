'use client';
import { clientFetch } from '@/lib/client-request';

import { PrivacyLink } from './privacy-link';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useFieldArray, useForm, useWatch, type FieldPath } from 'react-hook-form';
import { z } from '@/lib/validation/runtime';
import { ArrowRight, Check, FileCheck2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  FormField,
  TextField,
  Select,
  Checkbox,
  RequiredIndicator,
  RequiredNote,
} from '@/components/ui/primitives';
import {
  applicantSchema,
  guardianSchema,
  programSelectionSchema,
  academicRecordSchema,
  applicationSchema,
  type ApplicationInput,
} from '@/lib/admissions/contracts';
import type { PublicAdmissions } from '@/repositories/admissions';
import type { ApplicationReceipt } from '@/services/admission-applications';
import type { Success, Failure } from '@/types/api';
import { useEditorReady } from './use-editor-ready';
type Values = Omit<ApplicationInput, 'consent' | 'guardianConsent'> & {
  consent: boolean;
  guardianConsent: boolean;
};
const steps = [
  'Applicant',
  'Guardian & contact',
  'Program & subjects',
  'Academic record',
  'Review & submit',
];
const emptyAcademic = () => ({
  exam: '',
  board: '',
  year: new Date().getFullYear(),
  totalMarks: 0,
  obtainedMarks: 0,
});
function fieldLabel(path: string) {
  const labels: Record<string, string> = {
    'applicant.name': 'Applicant full name',
    'applicant.email': 'Applicant email',
    'applicant.phone': 'Applicant phone',
    'guardian.name': 'Parent or guardian name',
    'guardian.phone': 'Parent or guardian phone',
    'guardian.relationship': 'Relationship',
    programSlug: 'Program',
    combination: 'Subject combination',
    consent: 'Privacy consent',
    guardianConsent: 'Guardian consent',
    exam: 'examination',
    board: 'board',
    year: 'passing year',
    totalMarks: 'total marks',
    obtainedMarks: 'obtained marks',
  };
  const academic = /^academics\.(\d+)\.(\w+)$/.exec(path);
  return academic
    ? `Academic record ${Number(academic[1]) + 1}, ${labels[academic[2]] ?? 'details'}`
    : (labels[path] ?? 'Application details');
}
export function AdmissionApplicationForm({
  programs,
  policy,
  policyToken,
  selected,
}: {
  programs: PublicAdmissions['programs'];
  policy: NonNullable<PublicAdmissions['content']>['applicationPolicy'];
  policyToken: string;
  selected?: string;
}) {
  const ready = useEditorReady(),
    [step, setStep] = useState(0),
    [busy, setBusy] = useState(false),
    [errors, setErrors] = useState<{ path: string; message: string }[]>([]),
    [failure, setFailure] = useState(''),
    [receipt, setReceipt] = useState<ApplicationReceipt | null>(null);
  const lock = useRef(false),
    requestKey = useRef(''),
    priorPayload = useRef(''),
    heading = useRef<HTMLHeadingElement>(null),
    summary = useRef<HTMLDivElement>(null);
  const form = useForm<Values>({
    defaultValues: {
      applicant: { name: '', email: '', phone: '' },
      guardian: { name: '', relationship: 'parent', phone: '' },
      programSlug: programs.some((p) => p.slug === selected) ? selected : '',
      combination: '',
      academics: [emptyAcademic()],
      policyRevision: policy.revision,
      policyToken,
      consent: false,
      guardianConsent: false,
    },
    shouldUnregister: false,
  });
  const records = useFieldArray({ control: form.control, name: 'academics' });
  const [applicant, guardian, programSlug, combination, academics] = useWatch({
    control: form.control,
    name: ['applicant', 'guardian', 'programSlug', 'combination', 'academics'],
  });
  const values = { applicant, guardian, programSlug, combination, academics },
    chosen = programs.find((p) => p.slug === programSlug);
  useEffect(() => {
    heading.current?.focus();
  }, [step, receipt]);
  function validationIssues(issues: z.core.$ZodIssue[], prefix = '') {
    const list = issues.map((i) => ({ path: `${prefix}${i.path.join('.')}`, message: i.message }));
    setErrors(list);
    for (const issue of list)
      form.setError(issue.path as FieldPath<Values>, { message: issue.message });
    requestAnimationFrame(() => {
      const first = list[0];
      const el = first ? document.getElementById(`apply-${first.path}`) : null;
      if (el) {
        el.focus();
      } else {
        summary.current?.focus();
      }
    });
  }
  function advance() {
    form.clearErrors();
    setErrors([]);
    setFailure('');
    const data = form.getValues();
    const result =
      step === 0
        ? applicantSchema.safeParse(data.applicant)
        : step === 1
          ? guardianSchema.safeParse(data.guardian)
          : step === 2
            ? programSelectionSchema.safeParse({
                programSlug: data.programSlug,
                combination: data.combination,
              })
            : z.array(academicRecordSchema).min(1).max(5).safeParse(data.academics);
    const parsed = result;
    if (!parsed.success) {
      validationIssues(
        parsed.error.issues,
        step === 0 ? 'applicant.' : step === 1 ? 'guardian.' : step === 3 ? 'academics.' : '',
      );
      return;
    }
    if (
      step === 2 &&
      (!chosen ||
        (chosen.combinations.length > 0 && !chosen.combinations.includes(data.combination)))
    ) {
      validationIssues([
        {
          code: 'custom',
          path: ['combination'],
          message: 'Choose an approved subject combination.',
        },
      ]);
      return;
    }
    setStep(step + 1);
  }
  async function submit() {
    if (lock.current) return;
    if (step < 4) {
      advance();
      return;
    }
    const parsed = applicationSchema.safeParse(form.getValues());
    if (!parsed.success) {
      validationIssues(parsed.error.issues);
      return;
    }
    lock.current = true;
    setBusy(true);
    setFailure('');
    setErrors([]);
    const payload = JSON.stringify(parsed.data);
    if (!requestKey.current || priorPayload.current !== payload) {
      requestKey.current = crypto.randomUUID();
      priorPayload.current = payload;
    }
    try {
      const response = await clientFetch('/api/admissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': requestKey.current },
        body: payload,
      });
      const result = (await response.json()) as Success<ApplicationReceipt> | Failure;
      if (!result.success) throw new Error(result.error.message);
      setReceipt(result.data);
    } catch (e) {
      setFailure(
        e instanceof Error
          ? e.message
          : 'The connection failed. Your entries remain here. Retry with the same application to avoid a duplicate.',
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function input(
    path: FieldPath<Values>,
    label: string,
    props: {
      type?: string;
      autoComplete?: string;
      inputMode?: 'tel' | 'numeric' | 'email';
      maxLength?: number;
      min?: number;
      max?: number;
      required?: boolean;
    } = {},
  ) {
    const error = form.getFieldState(path, form.formState).error?.message,
      id = `apply-${path}`,
      isRequired = props.required ?? true;
    return (
      <FormField key={path} id={id} label={label} error={error} required={isRequired}>
        <TextField
          id={id}
          required={isRequired}
          aria-required={isRequired}
          {...props}
          {...form.register(path, { valueAsNumber: props.type === 'number' })}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
        />
      </FormField>
    );
  }
  if (receipt)
    return (
      <section className="application-receipt" aria-labelledby="receipt-title">
        <FileCheck2 size={42} strokeWidth={1} aria-hidden />
        <p className="eyebrow">Application saved</p>
        <h2 id="receipt-title" tabIndex={-1} ref={heading}>
          Your next chapter is on its way.
        </h2>
        <p>Your application was received. Keep this reference safely.</p>
        <p className="application-reference">{receipt.reference}</p>
        <p>This is a receipt, not an admission decision or a reserved place.</p>
        <p role="status">
          {receipt.acknowledgmentStatus === 'sent'
            ? 'Your receipt was accepted by the configured email service.'
            : 'Your application is saved. The email receipt is pending; you can retry delivery safely.'}
        </p>
        {receipt.acknowledgmentStatus !== 'sent' && (
          <Button loading={busy} onClick={() => void submit()}>
            Retry email delivery
          </Button>
        )}
        {failure && (
          <p role="alert" className="error">
            {failure}
          </p>
        )}
        <div className="editor-actions">
          <Button asChild>
            <Link href="/admissions/track">
              Track your application <ArrowRight size={17} aria-hidden />
            </Link>
          </Button>
          <Link href="/admissions">Back to admissions</Link>
        </div>
      </section>
    );
  return (
    <div className="application-layout">
      <aside className="application-aside">
        <p className="eyebrow">A thoughtful beginning</p>
        <h2>
          Make room
          <br />
          for what’s next.
        </h2>
        <p>Take one step at a time. Review everything before you send.</p>
        <ol aria-label="Application progress" className="application-progress">
          {steps.map((title, i) => (
            <li key={title} aria-current={step === i ? 'step' : undefined}>
              <span aria-hidden>
                {i < step ? <Check size={16} /> : String(i + 1).padStart(2, '0')}
              </span>
              {title}
            </li>
          ))}
        </ol>
        <p className="small-copy">
          <ShieldCheck size={18} aria-hidden /> Entries stay in this page’s memory; there is no
          saved draft. Keep this tab open until you receive a receipt.
        </p>
        <Link className="text-link" href="/contact?category=admissions#inquiry">
          Need assistance?
        </Link>
      </aside>
      <form
        method="post"
        className="application-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        aria-busy={!ready || busy}
      >
        <p className="eyebrow">Step {step + 1} of 5</p>
        <h2 ref={heading} tabIndex={-1}>
          {steps[step]}
        </h2>
        {errors.length > 0 && (
          <div ref={summary} tabIndex={-1} role="alert" className="notice error">
            <strong>Please check these fields.</strong>
            <ul>
              {errors.map((e, i) => (
                <li key={i}>
                  <a
                    href={`#apply-${e.path}`}
                    onClick={(event) => {
                      event.preventDefault();
                      document.getElementById(`apply-${e.path}`)?.focus();
                    }}
                  >
                    {fieldLabel(e.path)}: {e.message}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
        {failure && (
          <p role="alert" className="notice error">
            {failure} Your entries remain on this page. You can retry safely.
          </p>
        )}
        <PrivacyLink />
        <fieldset disabled={!ready || busy} className="inquiry-fields">
          <legend className="sr-only">{steps[step]}</legend>
          {step === 0 && (
            <>
              <RequiredNote />
              <p>
                Use an email inbox you can access. You’ll need it to verify your tracking requests.
              </p>
              {input('applicant.name', 'Applicant full name', {
                autoComplete: 'name',
                maxLength: 100,
              })}
              {input('applicant.email', 'Applicant email', {
                type: 'email',
                autoComplete: 'email',
                inputMode: 'email',
                maxLength: 254,
              })}
              {input('applicant.phone', 'Applicant phone', {
                type: 'tel',
                autoComplete: 'tel',
                inputMode: 'tel',
                maxLength: 25,
              })}
              <p className="field-hint">
                Pakistan format, for example 0300 1234567 or +92 300 1234567.
              </p>
            </>
          )}
          {step === 1 && (
            <>
              <RequiredNote />
              <p>
                Share these details only with the person’s permission. Read the approved guardian
                statement at review.
              </p>
              {input('guardian.name', 'Parent or guardian full name', { maxLength: 100 })}
              <FormField id="apply-guardian.relationship" label="Relationship" required>
                <Select
                  id="apply-guardian.relationship"
                  required
                  aria-required="true"
                  {...form.register('guardian.relationship')}
                >
                  <option value="parent">Parent</option>
                  <option value="guardian">Guardian</option>
                </Select>
              </FormField>
              {input('guardian.phone', 'Parent or guardian phone', {
                type: 'tel',
                inputMode: 'tel',
                maxLength: 25,
              })}
            </>
          )}
          {step === 2 && (
            <>
              <RequiredNote />
              <FormField
                id="apply-programSlug"
                label="Program"
                required
                error={form.formState.errors.programSlug?.message}
              >
                <Select
                  id="apply-programSlug"
                  required
                  aria-required="true"
                  {...form.register('programSlug', {
                    onChange: () => form.setValue('combination', ''),
                  })}
                >
                  <option value="">Choose an open program</option>
                  {programs.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.title}
                    </option>
                  ))}
                </Select>
              </FormField>
              {chosen && (
                <>
                  <p>{chosen.summary}</p>
                  {chosen.combinations.length > 0 ? (
                    <FormField
                      id="apply-combination"
                      label="Approved subject combination"
                      required
                      error={form.formState.errors.combination?.message}
                    >
                      <Select
                        id="apply-combination"
                        required
                        aria-required="true"
                        {...form.register('combination')}
                      >
                        <option value="">Choose a combination</option>
                        {chosen.combinations.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                  ) : (
                    <div className="notice">
                      <strong>Published subjects</strong>
                      <p>
                        {chosen.subjects.join(' · ') ||
                          'Subject guidance will be confirmed by admissions.'}
                      </p>
                    </div>
                  )}
                  <p className="small-copy">
                    Submitting this form does not establish eligibility. Admissions staff review
                    applications.
                  </p>
                </>
              )}
            </>
          )}
          {step === 3 && (
            <>
              <RequiredNote />
              <p>Enter completed examinations only. No document uploads are requested.</p>
              {records.fields.map((row, index) => (
                <fieldset className="academic-record" key={row.id}>
                  <legend>Academic record {index + 1}</legend>
                  {input(`academics.${index}.exam`, 'Examination', { maxLength: 100 })}
                  {input(`academics.${index}.board`, 'Board or awarding institution', {
                    maxLength: 160,
                  })}
                  <div className="application-field-row">
                    {input(`academics.${index}.year`, 'Passing year', {
                      type: 'number',
                      inputMode: 'numeric',
                      min: 1970,
                      max: new Date().getFullYear(),
                    })}
                    {input(`academics.${index}.totalMarks`, 'Total marks', {
                      type: 'number',
                      inputMode: 'numeric',
                      min: 1,
                      max: 100000,
                    })}
                    {input(`academics.${index}.obtainedMarks`, 'Obtained marks', {
                      type: 'number',
                      inputMode: 'numeric',
                      min: 0,
                      max: 100000,
                    })}
                  </div>
                  {records.fields.length > 1 && (
                    <Button type="button" variant="outline" onClick={() => records.remove(index)}>
                      Remove record {index + 1}
                    </Button>
                  )}
                </fieldset>
              ))}
              {records.fields.length < 5 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => records.append(emptyAcademic())}
                >
                  Add academic record
                </Button>
              )}
            </>
          )}
          {step === 4 && (
            <>
              <RequiredNote />
              <p>Check your entries. Use Previous to make changes before submitting.</p>
              <dl className="application-review">
                <div>
                  <dt>Applicant</dt>
                  <dd>
                    {values.applicant.name}
                    <br />
                    {values.applicant.email}
                    <br />
                    {values.applicant.phone}
                  </dd>
                </div>
                <div>
                  <dt>Guardian</dt>
                  <dd>
                    {values.guardian.name} ({values.guardian.relationship})<br />
                    {values.guardian.phone}
                  </dd>
                </div>
                <div>
                  <dt>Program &amp; subjects</dt>
                  <dd>
                    {chosen?.title}
                    <br />
                    {values.combination || chosen?.subjects.join(' · ')}
                  </dd>
                </div>
                {values.academics.map((r, i) => (
                  <div key={i}>
                    <dt>Academic record {i + 1}</dt>
                    <dd>
                      {r.exam} · {r.board} · {r.year}
                      <br />
                      {r.obtainedMarks} / {r.totalMarks} marks
                    </dd>
                  </div>
                ))}
              </dl>
              <section id="application-privacy">
                <h3>Application privacy notice</h3>
                <p className="preserve-lines">{policy.privacyNotice}</p>
                <p>
                  Notice revision: {policy.revision}. Retention review: {policy.retentionDays} days
                  after submission.
                </p>
                <p className="preserve-lines">{policy.guardianConsent}</p>
              </section>
              <label className="approval-check" htmlFor="apply-consent">
                <Checkbox
                  id="apply-consent"
                  required
                  aria-required="true"
                  {...form.register('consent')}
                />{' '}
                I have read the application privacy notice and consent to this application being
                processed. <RequiredIndicator />
              </label>
              <label className="approval-check" htmlFor="apply-guardianConsent">
                <Checkbox
                  id="apply-guardianConsent"
                  required
                  aria-required="true"
                  {...form.register('guardianConsent')}
                />{' '}
                I confirm the guardian consent statement and that I have permission to share these
                details. <RequiredIndicator />
              </label>
            </>
          )}
          <div className="application-actions">
            {step > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setStep(step - 1);
                  setErrors([]);
                  form.clearErrors();
                }}
              >
                Previous
              </Button>
            )}
            <Button type="submit" loading={busy}>
              {step === 4 ? 'Submit application' : 'Continue'}
              <ArrowRight size={17} aria-hidden />
            </Button>
          </div>
        </fieldset>
        <p className="small-copy">
          Identity numbers, date of birth, religion, gender, blood group and attachments are not
          collected here.
        </p>
      </form>
    </div>
  );
}
