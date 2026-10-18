import { describe, expect, it } from 'vitest';
import {
  facultyDraftSchema,
  vacancyDraftSchema,
  directoryQuerySchema,
} from '@/lib/content/directory';
describe('Faculty and vacancy contracts', () => {
  it('keeps public profile approval opt-in and rejects private contact and HTML', () => {
    const data = facultyDraftSchema.parse({
      title: 'Synthetic Lecturer',
      slug: 'synthetic-lecturer',
    });
    expect(data).toMatchObject({
      department: '',
      currentAppointmentVerified: false,
      consentApproved: false,
      portraitApprovalConfirmed: false,
      verifiedUntil: null,
      assetId: null,
    });
    for (const extra of [
      { email: 'private@example.test' },
      { privateContact: 'secret' },
      { biography: '<script>bad</script>' },
      { qualifications: ['<b>fake</b>'] },
    ])
      expect(facultyDraftSchema.safeParse({ ...data, ...extra }).success).toBe(false);
  });
  it('bounds qualifications, years and verification dates', () => {
    const input = { title: 'Synthetic', slug: 'synthetic' };
    for (const fields of [
      { qualifications: Array(9).fill('Synthetic') },
      { appointmentYear: new Date().getFullYear() + 1 },
      { verifiedUntil: 'tomorrow' },
      { department: 'a'.repeat(121) },
    ])
      expect(facultyDraftSchema.safeParse({ ...input, ...fields }).success).toBe(false);
  });
  it('keeps recruitment closed by default and refuses invented categories, URLs and body markup', () => {
    const data = vacancyDraftSchema.parse({ title: 'Synthetic role', slug: 'synthetic-role' });
    expect(data.recruitmentStatus).toBe('closed');
    for (const fields of [
      { category: 'worldwide' },
      { employmentType: 'unverified' },
      { description: '<iframe>' },
      { applyUrl: 'javascript:alert(1)' },
      { closesAt: 'Friday' },
    ])
      expect(vacancyDraftSchema.safeParse({ ...data, ...fields }).success).toBe(false);
  });
  it('bounds literal searches and refuses query operators or arbitrary fields', () => {
    expect(directoryQuerySchema.parse({ q: 'Physics.*', department: 'Synthetic science' }).q).toBe(
      'Physics.*',
    );
    for (const query of [
      { q: { $ne: null } },
      { category: 'fake' },
      { limit: 25 },
      { page: 0 },
      { private: true },
      { q: '<script>' },
    ])
      expect(directoryQuerySchema.safeParse(query).success).toBe(false);
  });
});
