# Recruitment and website support operations

Prompts 17/18 extend the existing website. They create no student/staff portal or ERP role. Genuine vacancies, contact channels, collection/retention policy and operational access still need college approval. Ordinary admission intake remains disabled behind its existing approvals.

## Confidential editorial permissions

An existing enabled Admin or Editor needs the separate `recruitmentAccess` or `supportAccess` capability. Neither capability is granted automatically, including to Admins. The studio shows only the corresponding permitted links. APIs reread enabled account/capability on every request; access revocation does not require waiting for cookie expiry. Detail reads and file downloads create private access audits. Ticket changes independently record the acting editor in immutable history.

An authorized local operator can grant or revoke an existing account's capability from `apps/web`:

```powershell
$env:PRIVATE_EDITOR_EMAIL = 'reviewer@example.test' # replace with the approved existing account
$env:PRIVATE_ACCESS_PURPOSE = 'recruitment' # or support
$env:PRIVATE_ACCESS_ENABLED = 'true' # false revokes
pnpm exec node --conditions=react-server --import tsx scripts/private-access.ts
```

The command records the target account and an explicitly labelled local-operator action. It creates no account/password and prints no email/password. It is not a web-accessible self-grant endpoint. Fixture reviewers are disabled by test teardown and must not become real accounts.

Recruitment desk: `/studio/recruitment`; support desk: `/studio/support`. Latest 50 records are loaded explicitly; support also accepts a known reference for older records. Public reference-only lookup is unavailable. Raw resume/screenshot bytes and personal information are excluded from ordinary model queries. MongoDB stores attachments privately, never in `public/` or the approved public-media collection. This is not application-level encryption: production MongoDB/backups require protected encrypted storage and restricted network/operator access.

## Applications and private documents

Only a currently approved, released, open and unexpired vacancy accepts a new job application. Deadlines use server instants; the page displays Pakistan time. An accepted payload retried with its original idempotency key returns its existing receipt even after closure. Unknown/private/closed detail pages return actual 404s. Save/reference/acknowledgment do not imply appointment or a promised response time. JobPosting markup remains withheld without complete approved structured employer/address facts.

Required application fields: name, validated email and phone, relevant qualifications/experience, PDF/DOCX resume and explicit consent; message is optional. Do not collect identity documents, financial data or unrelated private information. Resume filenames are discarded; downloads have generated fixed filenames, attachment disposition, no-store, nosniff and sandbox headers. No CV is attached to any email or sent to the general editorial inbox.

Maximum file size is 3 MB. PDF header/catalog/end markers are required; encrypted and known active-document features are refused. DOCX requires valid bounded ZIP local/central records, matching CRCs, required OOXML parts and allowlisted names; macros, embedded objects, external relationships, DTD/entities and unsafe paths are refused. Conservative restrictions can reject complex legitimate documents; users can submit a simpler PDF/DOCX.

Optional support screenshots are **PNG only**: non-interlaced, 8-bit RGB/RGBA, at most 3 MB, 6,000 pixels per side and 8 million pixels total. Every chunk CRC, decompressed row size and filter byte is checked. Ancillary metadata is removed; animated, palette, grayscale, SVG, JPEG and invalid files are refused. This narrow image-only contract is stated in the form. Staff download through a capability-checked audited API; the visitor response contains no upload URL.

## Malware scanning and deployment requirement

Structural validation is not antivirus. Loopback development/test may use the visibly disclosed `local-structural-only` fallback for synthetic files. All production builds, including loopback production verification, and all non-loopback development intake require a clean scanner response. Missing configuration, unreachable scanner, timeout, malformed response or scan error returns 503 without persisting the upload. A detected file is rejected. No failed file becomes a public or downloadable record.

Set `CLAMAV_HOST` and `CLAMAV_PORT` (default 3310) to an operational ClamAV daemon on a trusted private network. An empty host is treated as unconfigured. Maintain current signatures, resource limits and health monitoring; set the daemon stream limit to at least the application's 3 MB file limit. The client uses [ClamAV INSTREAM framing](https://docs.clamav.net/manual/Usage/ClamdProtocol.html), never an attacker-supplied filesystem path. Clamd TCP is not authenticated/encrypted by the daemon; do not expose it to untrusted networks. Protocol behavior and production fail-closed handling were tested; an actual production engine/signature service was not installed or certified in this workspace.

Before real collection, management must approve the privacy/retention notice, authorized reviewers and recruitment/contact policies; operators must verify protected MongoDB/backups, maintained antivirus, HTTPS, sender/domain configuration and scheduled mail retry. Real vacancies still need their existing publication approval. These operational prerequisites are not claimed as complete by synthetic tests.

## Ticket lifecycle and confidential follow-up

The public form supports Website Bug, Admission Inquiry, Incorrect Website Information, Accessibility Issue, Website Media/Content and Other. Name is optional; email is required for secure follow-up and phone is optional. Subject, bounded plain-text description and privacy acknowledgment are required. A working Contact link preselects a confidential contact request; sensitive student/employee allegations must be described only through the private process confirmed by the college, not this website form. There are no publicly visible tickets.

Each ticket gets an unpredictable `TKT-UUID` reference, initial `received` event and a signed emailed follow-up link valid for 14 days. The link is a bearer credential: keep it private and protect Mailpit/mailbox access. It can be reopened until expiry. The token travels in the URL fragment, is removed from browser history immediately by the follow-up component, and is exchanged in an origin-checked POST for a random server-stored hashed session. Cookies are HttpOnly/SameSite Strict, Secure in production and expire within one hour (or earlier link expiry). Private routes have noindex/no-store/no-referrer protection and are excluded from sitemap. A reference alone cannot authenticate. Visitors cannot select another ticket via query parameters.

Visitor status contains only that ticket's subject/category/reference, status and public history. It excludes original description/contact details, private notes, assignment, staff identities and attachments. Staff can assign only an enabled support-capable reviewer, add internal notes, post a visitor reply and change status. Every mutation is versioned and atomically appends timestamped editor-attributed events. Concurrent stale updates return 409 and must be reloaded; the UI preserves drafts on failure. The list updates its status after a successful edit.

Statuses are `received`, `in_progress`, `awaiting_information`, `resolved`, `closed`. Normal review can request information, resolve or close; resolved/closed tickets can be reopened to `in_progress`. Invalid jumps and empty updates are rejected. History is bounded to 200 events; exceeding this returns an explicit follow-up instruction rather than deleting old audit entries. Visitor follow-up is read-only; no resolution-feedback or visitor-reply widget is displayed. Staff should state a confirmed response channel when requesting additional information.

Public status/reply changes queue update mail; internal notes/assignment alone do not notify visitors. Emails contain only reference and a private link, not descriptions, replies, internal notes or attachments. Persistence and events precede sending. Durable pending events and expiring ticket/application leases support bounded at-least-once retries:

```powershell
pnpm --filter @scott/web email:retry
```

A crash after SMTP acceptance but before status persistence can duplicate an email; it does not duplicate the application or ticket. Run the retry command on a supervised schedule in production. The command now retries job acknowledgments and pending ticket events alongside existing contact/admission/code delivery. Old version-1 support records and their notification retry are preserved; they are not silently migrated into the new version-2 desk/history/link contract. No legacy record was erased.

## Local verification

Start the existing local MongoDB and Mailpit services, preserving their data. `pnpm seed` adds indexes and preserves existing settings and records. No credentials, production facts or permission grants are seeded.

```powershell
pnpm test
pnpm test:integration
pnpm --filter @scott/web exec playwright test --config playwright.private.config.ts
pnpm build
pnpm --filter @scott/web exec playwright test --config playwright.private-production.config.ts
```

Browser configs use isolated guarded loopback databases and retain data. Production acceptance starts the built standalone server on 3901, loading the existing ignored local environment without copying credentials into evidence, and checks missing-scanner rejection. The helper copies only built static/public assets into the generated standalone tree. It is a verification helper, not a public deployment claim. Real acknowledgment capture is Mailpit only; upstream inbox delivery, external hosting and real institutional approval remain unverified.
