import { describe, expect, it } from 'vitest';
import {
  academicRecordSchema,
  applicantSchema,
  applicationSchema,
  applicationPolicySchema,
  trackingStartSchema,
  trackingVerifySchema,
} from '@/lib/admissions/contracts';
import { syntheticApplication } from '../fixtures/admissions';
describe('Public application and private tracking contracts', () => {
  it('normalizes Pakistan numbers and rejects invalid contacts and hidden sensitive fields', () => {
    for (const phone of ['0300 1234567', '+92 300 1234567', '0092 300 1234567'])
      expect(
        applicantSchema.parse({ name: 'Synthetic', email: 'synthetic@example.test', phone }).phone,
      ).toBe('+923001234567');
    for (const phone of ['12345', '+15551234567', '030012345678'])
      expect(
        applicantSchema.safeParse({ name: 'Synthetic', email: 'synthetic@example.test', phone })
          .success,
      ).toBe(false);
    for (const extra of [
      { cnic: 'fake' },
      { attachments: [] },
      { religion: 'fake' },
      { birthDate: '2000-01-01' },
    ])
      expect(applicationSchema.safeParse({ ...syntheticApplication(), ...extra }).success).toBe(
        false,
      );
    expect(
      applicantSchema.safeParse({ ...syntheticApplication().applicant, cnic: 'fake' }).success,
    ).toBe(false);
  });
  it('bounds marks, years, text and repeatable academic rows', () => {
    const row = syntheticApplication().academics[0];
    for (const bad of [
      { obtainedMarks: 1101 },
      { totalMarks: 0 },
      { year: new Date().getFullYear() + 1 },
      { year: 1969 },
      { board: '<script>' },
      { obtainedMarks: -1 },
      { obtainedMarks: 1.5 },
    ])
      expect(academicRecordSchema.safeParse({ ...row, ...bad }).success).toBe(false);
    expect(
      applicationSchema.safeParse({ ...syntheticApplication(), academics: Array(6).fill(row) })
        .success,
    ).toBe(false);
    expect(applicationSchema.safeParse({ ...syntheticApplication(), academics: [] }).success).toBe(
      false,
    );
  });
  it('requires both consents and an exact versioned policy token', () => {
    expect(applicationSchema.safeParse(syntheticApplication()).success).toBe(true);
    for (const change of [
      { consent: false },
      { guardianConsent: false },
      { policyToken: 'wrong' },
      { policyRevision: '' },
    ])
      expect(applicationSchema.safeParse({ ...syntheticApplication(), ...change }).success).toBe(
        false,
      );
    expect(applicationPolicySchema.parse({}).enabled).toBe(false);
    expect(applicationPolicySchema.safeParse({ enabled: true }).success).toBe(false);
    expect(applicationPolicySchema.safeParse({ revision: '<bad-revision>' }).success).toBe(false);
  });
  it('rejects enumeration-shaped references, query operators and malformed verification codes', () => {
    for (const reference of ['SC-1', { $ne: null }, 'a'.repeat(200)])
      expect(
        trackingStartSchema.safeParse({ reference, email: 'synthetic@example.test' }).success,
      ).toBe(false);
    expect(
      trackingVerifySchema.safeParse({ challenge: 'a'.repeat(64), code: '12345678' }).success,
    ).toBe(true);
    for (const code of ['1234567', 'abcd1234', { $ne: null }])
      expect(trackingVerifySchema.safeParse({ challenge: 'a'.repeat(64), code }).success).toBe(
        false,
      );
  });
});
