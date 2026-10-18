# Website content studio operations

15 October 2026, Prompt 22. Extend this same app; no ERP is included. The public header has no studio link. `/studio` and every desk are noindex, absent from the public sitemap and authenticated on the server. Each protected API checks the live enabled account and its role/capabilities. Publication always also requires genuine verified content, not just a successful login.

## Accounts and confidential permissions

Use the existing local environment-driven `pnpm editor:create` CLI. Set `EDITOR_EMAIL`, `EDITOR_NAME`, `EDITOR_ROLE=WebsiteAdmin` or `WebsiteEditor`, and `EDITOR_PASSWORD` privately in your local shell. Consult `apps/web/scripts/create-editor.ts` for validation. Never paste passwords into chat, commit them, or use a shared default account. No public registration or default credentials exist. Historical `Admin` and `Editor` records remain compatible and display the website role names.

WebsiteEditor creates/edits drafts and requests review. WebsiteAdmin verifies evidence and approves publication. All ordinary edits withdraw the previous approval. Administrators can view the metadata-only website activity log. Existing admissions review remains administrator restricted. Recruitment, support and contact inquiry records require their separate live capabilities even for administrators.

For an existing account, set `PRIVATE_EDITOR_EMAIL`, `PRIVATE_ACCESS_PURPOSE=inquiry` (or `recruitment` / `support`) and `PRIVATE_ACCESS_ENABLED=true` or `false`, then run from `apps/web`:

```powershell
node --conditions=react-server --import tsx scripts/private-access.ts
```

Only an authorized local operator should grant access; no self-grant API exists. Permission changes take effect on the next request. Detail reads and permission actions are audited. Private inquiry notes are never emailed. No bulk download or publicly enumerable submission list is provided.

Passwords are hashed. Login is rate limited; sessions use random token digests, an eight-hour expiry, HttpOnly/SameSite=Strict cookies and Secure in production. Mutations validate their origin and payload. Account password changes verify the current password and atomically increment a credential version with the new hash. Every session checks that version, so stale sessions remain rejected even before expiry cleanup finishes. Changing the password also expires the stored sessions. Disabled accounts immediately lose access. There is no email password-reset service; the bootstrap CLI only creates new accounts and refuses to overwrite an existing one. Recovery requires a separately authorized local operator procedure. Browser account management is at `/studio/account`.

## Editing and approval

Dashboard counts distinguish draft, review, published state and archive. Dates, expiry, approval and approved media still determine public eligibility. Confidential unread counts are shown only to accounts with that capability. Existing news, programs, gallery, faculty, careers/applications, admissions and support desks remain available.

New desks:

- `/studio/faqs`: category/search/filter/paginated questions, plain answers, approved internal links and anchor keys.
- `/studio/notices`: public announcement drafts, ordered publication, expiry, review, archive and recovery.
- `/studio/legal/privacy` and `/studio/legal/terms`: editable sections, dates only when confirmed, private institutional signoff and recoverable revisions. Each document requires its own review evidence.
- `/studio/settings`: contact, hours, social links, home introduction/features, verified canonical organization origin and SEO defaults. Server secrets and SMTP credentials remain outside this editor.
- `/studio/inquiries`: explicit confidential capability; status filters, pagination, known-reference lookup, audited details and versioned internal review notes.
- `/studio/activity`: administrator-only paginated audit with actor, timestamp, endpoint, method, outcome and record identity where available. Bodies, query strings, passwords, tokens and private messages are excluded.

Use manual Save; the interface describes the result or retains entered values on failure. Draft → review → verified administrator approval → publication. Supply actual management/source references and required rights/consent before approving. Synthetic fixtures are never institutional approval. News retains preview, rich-content sanitization, approved media and scheduled publication. FAQ/legal/settings/announcement history records actor, timestamp and snapshots; recovering a revision creates a new unapproved draft. Existing desks have timestamped, actor-attributed mutation audit. Archive/withdraw actions require confirmation. Concurrent edits return a conflict instead of overwriting another editor. A 200-revision limit blocks further changes until an authorized operator preserves history; it never silently truncates it.

Settings publication uses the same explicit approval check and can expire. Editing them withdraws their public values. Canonical-origin editing does not enable indexing or change the separately configured `APP_URL`; both approvals must agree. Legal local draft previews are labeled and noindex. Production shows a pending document until institutional signoff is complete. Required sections and privacy collection/retention/processor/guardian/contact reviews cannot be omitted from approval. Policies remain drafts in the ordinary database.

## Separate demonstration data

From `apps/web`, choose a new **separate** loopback demonstration database:

```powershell
$env:SCOTT_DEMO_URI='mongodb://127.0.0.1:27018/scott_demo_your_private_demo'
pnpm seed:demo
```

The script refuses the ordinary configured database or an unrecognized URI. It adds idempotent, clearly labeled unapproved synthetic drafts for news, programs, albums, faculty, vacancies, FAQs, notices and the two legal documents. It creates no account/password, personal submissions or pretend image rights. Website records use a documented synthetic operator identity `000000000000000000000022`, which has no account or access. Explicitly select that database in a separate local app environment to inspect demos. Never point production at it. The ordinary `pnpm seed` only creates indexes and the existing disabled/unapproved admissions default.

## Retention and recovery

From `apps/web`, `pnpm submissions:retention` reports aggregate counts only. Optional `RETENTION_REVIEW_BEFORE` is an ISO timestamp. This command changes nothing. It complements the existing admissions report and does not invent a college retention period.

Before disposal, management must approve the actual record categories, basis, retention period, backup treatment, authorized operator and legal holds. Record the decision securely; take and verify an access-controlled backup; rehearse the approved redaction/disposal against a separate restored copy; verify public DTOs, access controls, attachments, histories and delivery retry behavior; then seek explicit authorization for the exact production cleanup. This batch performs no redaction, record deletion, database drop or destructive migration. Preserve audit history under the approved policy. Do not place backups, messages, CVs, tokens or credentials in repository artifacts.

Local email evidence proves Mailpit delivery only. Production requires approved domain/contacts, SMTP, privacy/terms and retention/processor review, media rights, operational upload antivirus and deployment verification. Admission intake remains disabled until its existing approvals are complete. See `PRIVATE_SUBMISSION_WORKFLOWS.md` for private file scanning and follow-up operations.
