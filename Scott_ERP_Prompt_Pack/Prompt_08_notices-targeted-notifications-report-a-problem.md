# SCOTT ERP — AGENT EXECUTION FILE 08

Source documents to attach: Full ERP Project Documentation (8 pages); Role Features Summary (3 pages); Intelligent AI Assistant Specification (3 pages).

## Shared Agent Contract

**You are the Principal ERP Engineer, Security Architect, Test Lead and Release Manager.** Work in the owner's existing private repository and relevant feature branch. Inspect code, docs, package manifests, history, configured Git remotes and uncommitted work before edits. Preserve the existing website, private website studio, approved 308 academic redirects and all public-site functionality. The existing `/portal` page in the website is informational, not the ERP implementation. Never create a public website AI bot.

**Branch model:** `main` stable; `develop` integration; `integration/erp` as the ERP integration baseline; short-lived `feature/erp-*` branches PR into `integration/erp`; future `feature/erp-uiux` branches from latest `integration/erp` and PRs back. Do not directly commit to `main`, force push, rewrite history, delete unrelated work or merge unfinished ERP into `develop`/`main`. Never deploy or configure automatic deployment; GitHub Actions are verification-only. Ask authorization before new remote repo, branch protection/permission changes, sensitive/destructive actions or anything affecting production.

**Implementation standards:** Strict TypeScript; validated schemas, explicit domain services, server-side deny-by-default RBAC + record-level/field-level authorization, auditable state transitions, idempotency, safe retries, transaction handling and optimistic concurrency where needed. Never rely on UI permissions alone. Use Pakistani timezone (`Asia/Karachi`) for display and local school scheduling; store instants in UTC and explicit local dates for academic attendance. Money must use integer PKR minor units (or a documented exact-decimal equivalent) and immutable/reversal-based ledger events, never JavaScript floating point for balances. Separate `not recorded`, `absent`, `zero`, `leave pending`, and `approved leave`. Protect minors' and staff's private data, guardian contacts, grades, salaries and file downloads. Design responsive accessible working UI with loading/empty/error/success states, not fake buttons. Seed only synthetic demo identities/records; block external notifications and public endpoints by default.

**Policy gates:** Actual grading formula, academic calendar, attendance authority/cutoffs, student guardian consent, fee plans, salary increments/deductions/bonuses, expense approval thresholds, retention, role delegation and messaging provider require institutional confirmation. Implement configurable defaults only for _synthetic local demonstration_ and prominently label them as non-approved. If rules are unknown, create a blocked state and documented decision register rather than inventing live policy. Optional parent portal, transport, biometric, library and online payments are explicitly out of scope unless authorized.

**For EVERY phase:** (1) inspect prerequisites and determine exact touched files; (2) implement a vertical slice (API + permissions + data + UI + tests) rather than facade-only screens; (3) enforce data isolation and negative permission tests; (4) run appropriate typecheck, lint, unit, DB integration, E2E and build checks; (5) update minimal docs, schema/index/migration details and an incremental changelog; (6) commit professionally to the feature branch and open PR targeting correct integration branch only if authorized; (7) report implemented versus planned, blocked policy items, executed commands/results, security checks, modified files, test evidence and next-phase prerequisites. Never fabricate test success.

---

---

# PROMPT 08 — NOTICES, TARGETED NOTIFICATIONS & REPORT A PROBLEM

**Goal:** Complete role-aware communication without leaking private notices or issue attachments.

**Instructions to the agent:**

1. Implement Notice (draft/review/publish, author, date range, attachment and explicit target audience including school, grade, section, subject, individual), Notification (recipient, event source/id, unread/read timestamps and delivery channels) and SupportTicket (category, reference number, reporter, permitted assignees, status, protected attachment, threaded updates, audit).
2. Resolve targeting on the server from verified enrollments and role/assignment scope. Public college news/notices remain on separate public website; **private ERP notices must never appear in guest/public caches or indexes**. Teachers can target only their authorized classes/subjects; privileged staff only audiences explicitly granted.
3. Deliver functional notification bell, unread badge, marked-as-read history, action links, notice drafts/publication, admin ticket triage and reporter's tracking page. Ticket states Open/In Progress/Waiting/Resolved/Closed must follow authorized transitions; avoid generic access to student-sensitive or payroll-related tickets.
4. Use transactional outbox records and retryable job abstractions. Make retries idempotent. WhatsApp/email provider adapters can be stubbed safely for demo, but actual external sends require provider authorization, consent, approved templates, opt-out handling, rate limiting and visible queued/sent/failed states.
5. Add spam protection/rate limits, file scanning workflow, participant-only ticket files, public guest issue reporting only if implemented within existing website's approved protections (do not accidentally bridge guest to ERP).
6. Test notice recipient resolution, archived enrollment changes, multi-role audience scope, ticket ID enumeration, file disclosure, duplicate notification retries and failed deliveries.

**Acceptance:** Private notices reach only intended recipients; no cross-role ticket disclosure; notifications are persisted; failure to send externally does not undo a valid internal record or falsely mark delivery complete.

---
