import { describe, it, expect } from 'vitest';
import { programDraftSchema } from '@/lib/content/programs';
import {
  admissionsContentSchema,
  admissionsMutationSchema,
  effectiveAdmissionsStatus,
  admissionInquiryHref,
} from '@/lib/content/admissions';
describe('Program detail and admission contracts', () => {
  const now = new Date('2026-10-15T00:00:00Z'),
    future = '2026-11-01T00:00:00Z';
  it('withholds stale status and observes both edges of the approved intake window', () => {
    const content = admissionsContentSchema.parse({ status: 'open', verifiedUntil: future });
    expect(effectiveAdmissionsStatus(null, now)).toBe('unknown');
    expect(effectiveAdmissionsStatus({ ...content, verifiedUntil: now.toISOString() }, now)).toBe(
      'unknown',
    );
    expect(effectiveAdmissionsStatus(content, now)).toBe('open');
    expect(effectiveAdmissionsStatus({ ...content, opensAt: future }, now)).toBe('closed');
    expect(effectiveAdmissionsStatus({ ...content, closesAt: now.toISOString() }, now)).toBe(
      'closed',
    );
    expect(effectiveAdmissionsStatus({ ...content, opensAt: now.toISOString() }, now)).toBe('open');
    expect(effectiveAdmissionsStatus({ ...content, status: 'closed' }, now)).toBe('closed');
  });
  it('rejects reversed windows, arbitrary settings and unsafe public text', () => {
    expect(
      admissionsContentSchema.safeParse({ opensAt: future, closesAt: now.toISOString() }).success,
    ).toBe(false);
    for (const fields of [
      { enabled: true },
      { status: 'enrolling' },
      { documents: ['<script>bad</script>'] },
      { faqs: [{ question: 'Q', answer: '<iframe>' }] },
      { responseNote: 'hello\u0001world' },
    ])
      expect(admissionsContentSchema.safeParse(fields).success).toBe(false);
    expect(
      admissionsMutationSchema.safeParse({ version: -1, action: 'publish', content: {} }).success,
    ).toBe(false);
  });
  it('keeps optional verified program details blank and bounds FAQs and pathways', () => {
    const input = { title: 'Synthetic program', slug: 'synthetic-program' };
    expect(programDraftSchema.parse(input)).toMatchObject({
      structure: '',
      accreditation: '',
      faqs: [],
      studyGoals: [],
      facilities: [],
      pathways: [],
    });
    expect(
      programDraftSchema.safeParse({ ...input, pathways: Array(13).fill('Pathway') }).success,
    ).toBe(false);
    expect(
      programDraftSchema.safeParse({ ...input, faqs: [{ question: 'Q', answer: '' }] }).success,
    ).toBe(false);
    expect(programDraftSchema.safeParse({ ...input, facilities: ['<b>Lab</b>'] }).success).toBe(
      false,
    );
  });
  it('preselects a contact inquiry safely and does not enable partial applications', () => {
    expect(admissionInquiryHref()).toBe('/contact?category=admissions#inquiry');
    expect(admissionInquiryHref('a&program=other')).toBe(
      '/contact?program=a%26program%3Dother#inquiry',
    );
    expect(admissionsContentSchema.parse({}).applicationPolicy.enabled).toBe(false);
  });
});
