import { applicationPolicySchema, type ApplicationInput } from '../../src/lib/admissions/contracts';
import { digest } from '../../src/lib/auth/crypto';
export const syntheticPolicy = applicationPolicySchema.parse({
  enabled: true,
  revision: 'SYNTHETIC-LOCAL-1',
  retentionDays: 30,
  privacyNotice:
    'SYNTHETIC LOCAL TEST ONLY. Contact, guardian and academic details are stored in a private local test database for application review by authorized administrators. Retention review occurs after 30 days; disposal and backups require an authorized operator. Ask admissions through the contact form about access or correction. This is not the college’s approved policy.',
  guardianConsent:
    'SYNTHETIC LOCAL TEST ONLY. Confirm permission from the parent or guardian before sharing their contact details for this test application. This statement does not approve a real institutional policy.',
});
export const syntheticApplication = (
  email = 'synthetic-applicant@example.test',
): ApplicationInput => ({
  applicant: { name: 'Synthetic Applicant', email, phone: '+923001234567' },
  guardian: { name: 'Synthetic Guardian', relationship: 'parent', phone: '+923011234567' },
  programSlug: 'synthetic-science',
  combination: 'Synthetic Physics / Mathematics',
  academics: [
    {
      exam: 'Synthetic examination',
      board: 'Synthetic test board',
      year: 2025,
      totalMarks: 1100,
      obtainedMarks: 900,
    },
  ],
  policyRevision: syntheticPolicy.revision,
  policyToken: digest(JSON.stringify(syntheticPolicy)),
  consent: true,
  guardianConsent: true,
});
