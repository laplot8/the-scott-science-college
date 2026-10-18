import { z } from '@/lib/validation/runtime';
import { verifiedLine, verifiedText } from './verification';
export const privacySections = [
  'scope',
  'contact',
  'admissions',
  'minors',
  'recruitment',
  'support',
  'staff-auth',
  'uploads',
  'storage-security',
  'email',
  'analytics-cookies',
  'retention',
  'choices-contact',
  'changes',
] as const;
export const termsSections = [
  'scope',
  'ownership',
  'conduct',
  'accuracy',
  'applications',
  'external-links',
  'availability',
  'privacy',
  'changes',
  'contact',
] as const;
export const legalDraftSchema = z
  .object({
    title: verifiedLine(160).min(5),
    slug: z.enum(['privacy', 'terms']),
    introduction: verifiedText(1500).min(20),
    revisionLabel: verifiedLine(80).min(1),
    effectiveDate: z.iso.date().nullable().default(null),
    revisedDate: z.iso.date().nullable().default(null),
    sections: z
      .array(
        z
          .object({
            id: z
              .string()
              .regex(/^[a-z][a-z0-9-]*$/)
              .max(80),
            title: verifiedLine(160).min(1),
            body: verifiedText(5000).min(10),
          })
          .strict(),
      )
      .min(1)
      .max(24)
      .refine(
        (rows) => new Set(rows.map((v) => v.id)).size === rows.length,
        'Section anchors must be unique.',
      )
      .refine((rows) => rows.length > 0, 'Include document sections.'),
    sourceReference: verifiedLine(1000).default(''),
    developmentOnly: z.boolean().default(true),
    publishedAt: z.iso.datetime({ offset: true }).nullable().default(null),
    expiresAt: z.iso.datetime({ offset: true }).nullable().default(null),
    institutionalReviewConfirmed: z.boolean().default(false),
    collectionMappingConfirmed: z.boolean().default(false),
    retentionConfirmed: z.boolean().default(false),
    processorsConfirmed: z.boolean().default(false),
    minorsConfirmed: z.boolean().default(false),
    contactConfirmed: z.boolean().default(false),
    retentionPolicy: verifiedText(2000).default(''),
    processorRegister: verifiedText(2000).default(''),
    privacyContact: verifiedText(1000).default(''),
    minorPolicy: verifiedText(2000).default(''),
    reviewReference: verifiedLine(1000).default(''),
    intellectualPropertyConfirmed: z.boolean().default(false),
    submissionConductConfirmed: z.boolean().default(false),
    externalLinksConfirmed: z.boolean().default(false),
    rightsPolicy: verifiedText(2000).default(''),
  })
  .strict()
  .superRefine((value, context) => {
    for (const id of value.slug === 'privacy' ? privacySections : termsSections)
      if (!value.sections.some((section) => section.id === id))
        context.addIssue({
          code: 'custom',
          path: ['sections'],
          message: `Required section: ${id}`,
        });
  });
export type LegalDraft = z.infer<typeof legalDraftSchema>;
export const termsTemplate = (): LegalDraft =>
  legalDraftSchema.parse({
    title: 'Website Terms of Use',
    slug: 'terms',
    introduction:
      'This local draft describes intended public website use and submission conduct. It requires institutional legal and management review before being published as final college terms.',
    revisionLabel: 'Draft for institutional review',
    sections: [
      {
        id: 'scope',
        title: 'Public website use',
        body: 'This website provides reviewed public information about the college and routes for website inquiries, authorized applications and website problem reports. Its restricted studio is for website editorial work. It is not a student or employee ERP, payment service or private examination-results portal. Use published information for guidance and confirm material application or visit details through the college.',
      },
      {
        id: 'ownership',
        title: 'Content and media ownership',
        body: 'Text, branding, photographs and other media may have different owners or license conditions. Publication on this website does not by itself grant permission to copy, alter, redistribute or claim ownership. Obtain appropriate permission from the college or relevant rights holder before reuse beyond an applicable permission. The institution must verify its ownership, licenses, consent and any permitted-use wording before approving these terms. No blanket ownership of third-party or historical media is asserted by this draft.',
      },
      {
        id: 'conduct',
        title: 'Responsible use and submissions',
        body: 'Use the forms for their stated purposes and provide relevant, accurate information you are authorized to share. Do not submit malware, credentials, impersonation, abusive material, unlawful material, unrelated sensitive records or other people’s information without appropriate permission. Do not try to bypass access controls, enumerate private records or disrupt the service. Report a website issue through the working problem-report route. Sensitive student or employee matters require the confidential process confirmed by the college; omit complaint details from the initial website request.',
      },
      {
        id: 'accuracy',
        title: 'Information and corrections',
        body: 'Admissions availability, program facts, scholarships, facilities, affiliation, employment and deadlines must be based on current approved information. A website listing is not a promise of availability or a substitute for confirmation of material details. If information appears incomplete, outdated or inaccurate, contact the college or submit a website information correction. This draft does not create an unapproved guarantee, legal waiver or claim of authority.',
      },
      {
        id: 'applications',
        title: 'Inquiries, applications and receipts',
        body: 'The contact form sends an inquiry, not an admission or job application. Where approved intake is available, the designated admission or vacancy form stores the requested application privately and returns a reference. A receipt or SMTP acknowledgment confirms storage or mail acceptance only; it is not an admission decision, reserved place, employment offer or promised response time. Follow the approved program/vacancy process and verified closing instant. Admission intake remains subject to its existing policy/program gates. No external payment is collected by this app.',
      },
      {
        id: 'external-links',
        title: 'External links',
        body: 'An external site or social link is controlled by its operator and may change. Check that site’s own terms and privacy information before sharing data or relying on its content. An outbound link does not by itself establish college ownership, approval of every external statement or a guarantee of availability. This website uses allowed links and browser safety attributes, but it does not control external services.',
      },
      {
        id: 'availability',
        title: 'Availability and safe access',
        body: 'The website can be unavailable during maintenance, network failures, database errors or service-provider interruptions. Use the displayed retry or contact route when appropriate and avoid repeatedly submitting changed copies of the same request. Keep emailed tracking links and codes private; do not share editor passwords or sessions. The implementation uses security controls, but no absolute uptime, uninterrupted operation or complete security guarantee is made by this draft.',
      },
      {
        id: 'privacy',
        title: 'Private information and uploads',
        body: 'Read the separate website privacy notice before submitting information. Private applications, CVs, tickets and screenshots are not public content. Access depends on purpose-specific authorized staff permissions. Uploads must meet the stated type, structure, size and scanning rules. Only submit files and content you have permission to share, and leave out identity documents, passwords and unrelated sensitive material. These terms do not replace institution-approved collection, retention or confidential complaint processes.',
      },
      {
        id: 'changes',
        title: 'Revisions and approval',
        body: 'This local text is a draft requiring institutional legal and management approval. Editors maintain its sections, revision label and confirmed dates in the restricted website studio. Effective or revised dates are shown only when actually confirmed; none are invented. Archived text can be recovered for review as a new draft, without restoring its former approval. This draft does not select a jurisdiction, invent legal rights or establish an unapproved institutional policy.',
      },
      {
        id: 'contact',
        title: 'Contact and questions',
        body: 'Use Contact for website questions, permissions requests or a request for a confidential contact channel. Use Report a Problem for website bugs, accessibility issues or inaccurate public information. Do not include passwords, identity documents or sensitive complaint details in an initial website message. The institution must confirm its authorized contact process before publishing final terms.',
      },
    ],
  });
export const privacyTemplate = (): LegalDraft =>
  legalDraftSchema.parse({
    title: 'Website Privacy Policy',
    slug: 'privacy',
    introduction:
      'This local draft describes data handled by the implemented public website and its restricted editorial tools. It requires institutional legal and management review before use as the final college policy.',
    revisionLabel: 'Draft for institutional review',
    sections: [
      {
        id: 'scope',
        title: 'Scope of this website',
        body: 'The website publishes reviewed college information and receives website inquiries, applications when authorized, and website problem reports. It is not a student or staff ERP portal. Private examination records, attendance, salaries, fee accounts and external payments are outside this website.',
      },
      {
        id: 'contact',
        title: 'Contact inquiries',
        body: 'The contact form asks for name, email, a category, message and consent; phone and subject are optional. These details are stored privately to handle the inquiry. A generated reference is returned. Acknowledgments and reference-only inbox notifications are queued after storage; an email failure does not erase the inquiry.',
      },
      {
        id: 'admissions',
        title: 'Admission applications and tracking',
        body: 'Admission intake remains disabled unless current program, intake and collection policies are approved. The implemented form can collect applicant name, email and phone; guardian name, relationship and phone; selected program and subject combination; and applicant-supplied prior academic examination, board, year and marks. It records consent and the approved collection-notice revision. It does not request identity numbers, date of birth, religion, financial information or attachments. A receipt is not an admission decision. Tracking uses an emailed one-time code bound to the requesting browser and returns a limited status view, not the original academic or guardian record.',
      },
      {
        id: 'minors',
        title: 'Guardian and minor information',
        body: 'The admission flow requires acknowledgment of the institution-approved guardian statement and permission to share guardian contact information. Applicants should provide only the requested information and obtain appropriate permission. The college must confirm its guardian/minor handling and retention process before real intake. No separate student or minor account is created by these public forms.',
      },
      {
        id: 'recruitment',
        title: 'Career applications',
        body: 'For an approved open vacancy, the job form collects name, email, phone, relevant qualifications and experience, a PDF or DOCX resume, optional message and explicit consent. Applications and CVs are private. Only enabled editors expressly granted recruitment access can read details or download a CV; those accesses are audited. The acknowledgment does not attach the CV and is not an employment offer.',
      },
      {
        id: 'support',
        title: 'Website reports and ticket follow-up',
        body: 'Website reports collect category, short subject, description, response email and privacy acknowledgment. Name, phone and a PNG screenshot are optional. The ticket records status and public history; authorized support staff can assign it, add private internal notes and send a visitor reply. Sensitive student or employee complaints should not be described in this form. A signed emailed link is a bearer credential: anyone holding it may access that ticket status and public replies until it expires. Keep the link private. Visitor responses exclude private staff notes, assignment, staff identity, contact information, the original description and upload URLs.',
      },
      {
        id: 'staff-auth',
        title: 'Editorial staff authentication',
        body: 'Authorized website editors sign in with an account set up through a restricted local operator process; there is no public registration. Passwords are stored as salted hashes, not readable passwords. Opaque session cookies have a finite expiry, are HttpOnly and SameSite Strict, and require Secure transport in production. Enabled-account and purpose-specific permission checks run on protected access. Passwords, live tokens and submission bodies are excluded from application operational logs.',
      },
      {
        id: 'uploads',
        title: 'Uploads and file handling',
        body: 'Resumes are restricted to PDF or DOCX up to 3 MB. Optional support screenshots are restricted to supported non-interlaced RGB/RGBA PNG files up to 3 MB and 8 million pixels. Server validation checks file signatures and structure; screenshot metadata is stripped. Files remain private in MongoDB and downloads require authorized staff. Production uploads require an operational antivirus scanner and are refused on missing or failed scanning. Local development explicitly labels structural-only checks and must use synthetic files. Do not upload identity documents, passwords, faces or unrelated sensitive material.',
      },
      {
        id: 'storage-security',
        title: 'Storage, access and security controls',
        body: 'Editorial content, private form records, access/session data, abuse counters, audit history and queued mail states use MongoDB. Public media uses a separate approval-checked path; private CVs/screenshots are not public static assets. The implementation uses bounded server validation, strict allowlists, same-origin mutation checks, rate controls, private response caching restrictions, expiry checks and audited confidential access. These controls do not promise absolute security. Operators must confirm protected hosting, encrypted database/backups, network restrictions and their infrastructure logging practices before launch.',
      },
      {
        id: 'email',
        title: 'Email and configured service providers',
        body: 'SMTP is used for acknowledgments, configured reference-only inbox notifications, admission tracking codes and ticket-update links. The recipient address and message content needed for delivery pass to the configured mail service. Sensitive CVs, private notes and original application descriptions are not emailed as attachments or copied into notifications. Mailpit captures local test email only; a real hosting/mail/scanner provider register must be confirmed by management. SMTP handling is at-least-once: retry after a crash can duplicate an email without duplicating the stored submission.',
      },
      {
        id: 'analytics-cookies',
        title: 'Cookies, browser storage and analytics',
        body: 'Editorial authentication, browser-bound admission verification, admission status sessions and support follow-up use purpose-specific cookies. The implementation uses an eight-hour editorial session, a ten-minute admission code challenge, a fifteen-minute admission status session and a support session lasting at most one hour. Ticket links last fourteen days. Server expiry is enforced independently of background database expiry cleanup. Dismissed website notices use browser session storage. Unsubmitted application fields remain in React memory, not a saved browser draft. Web Vitals currently dispatches a local browser event only; no external analytics collector, advertising pixel or payment integration is installed by this app. Any future tracking or hosting-level collection requires review and a policy update.',
      },
      {
        id: 'retention',
        title: 'Retention and review',
        body: 'Private submissions, audit records, private files, mail captures and backups require an institution-approved retention and disposal process. This draft does not promise an unapproved deletion deadline. The admissions policy can set a retention review date; its current operator report identifies records due for review and does not delete them automatically. Expiring sessions/challenges and abuse counters are separate technical records. No automatic deletion of the main contact, admission, recruitment or ticket records is implemented. Management must confirm access, disposal and backup handling before real collection.',
      },
      {
        id: 'choices-contact',
        title: 'Questions, access and corrections',
        body: 'Use the working Contact page to ask how to raise a website privacy question, request correction or arrange a confidential contact channel. Do not include identity documents, credentials or sensitive complaint details in the first inquiry. Staff must confirm the appropriate verification and private handling process before disclosing records. No unconfirmed privacy officer, dedicated address, response deadline or legal entitlement is invented in this draft.',
      },
      {
        id: 'changes',
        title: 'Policy revisions',
        body: 'The website content studio stores legal drafts and editor-attributed revision history. Revision and effective dates are shown only when confirmed. Publication requires management/legal approval and confirmation of collection mapping, retention, processors, guardian handling and contact channels. Archived revisions can be recovered as new drafts; restoring text does not restore its former legal approval.',
      },
    ],
  });
