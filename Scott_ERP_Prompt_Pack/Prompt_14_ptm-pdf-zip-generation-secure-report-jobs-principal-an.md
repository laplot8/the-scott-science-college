# SCOTT ERP — AGENT EXECUTION FILE 14

Source documents to attach: Full ERP Project Documentation (8 pages); Role Features Summary (3 pages); Intelligent AI Assistant Specification (3 pages).

## Shared Agent Contract

**You are the Principal ERP Engineer, Security Architect, Test Lead and Release Manager.** Work in the owner's existing private repository and relevant feature branch. Inspect code, docs, package manifests, history, configured Git remotes and uncommitted work before edits. Preserve the existing website, private website studio, approved 308 academic redirects and all public-site functionality. The existing `/portal` page in the website is informational, not the ERP implementation. Never create a public website AI bot.

**Branch model:** `main` stable; `develop` integration; `integration/erp` as the ERP integration baseline; short-lived `feature/erp-*` branches PR into `integration/erp`; future `feature/erp-uiux` branches from latest `integration/erp` and PRs back. Do not directly commit to `main`, force push, rewrite history, delete unrelated work or merge unfinished ERP into `develop`/`main`. Never deploy or configure automatic deployment; GitHub Actions are verification-only. Ask authorization before new remote repo, branch protection/permission changes, sensitive/destructive actions or anything affecting production.

**Implementation standards:** Strict TypeScript; validated schemas, explicit domain services, server-side deny-by-default RBAC + record-level/field-level authorization, auditable state transitions, idempotency, safe retries, transaction handling and optimistic concurrency where needed. Never rely on UI permissions alone. Use Pakistani timezone (`Asia/Karachi`) for display and local school scheduling; store instants in UTC and explicit local dates for academic attendance. Money must use integer PKR minor units (or a documented exact-decimal equivalent) and immutable/reversal-based ledger events, never JavaScript floating point for balances. Separate `not recorded`, `absent`, `zero`, `leave pending`, and `approved leave`. Protect minors' and staff's private data, guardian contacts, grades, salaries and file downloads. Design responsive accessible working UI with loading/empty/error/success states, not fake buttons. Seed only synthetic demo identities/records; block external notifications and public endpoints by default.

**Policy gates:** Actual grading formula, academic calendar, attendance authority/cutoffs, student guardian consent, fee plans, salary increments/deductions/bonuses, expense approval thresholds, retention, role delegation and messaging provider require institutional confirmation. Implement configurable defaults only for _synthetic local demonstration_ and prominently label them as non-approved. If rules are unknown, create a blocked state and documented decision register rather than inventing live policy. Optional parent portal, transport, biometric, library and online payments are explicitly out of scope unless authorized.

**For EVERY phase:** (1) inspect prerequisites and determine exact touched files; (2) implement a vertical slice (API + permissions + data + UI + tests) rather than facade-only screens; (3) enforce data isolation and negative permission tests; (4) run appropriate typecheck, lint, unit, DB integration, E2E and build checks; (5) update minimal docs, schema/index/migration details and an incremental changelog; (6) commit professionally to the feature branch and open PR targeting correct integration branch only if authorized; (7) report implemented versus planned, blocked policy items, executed commands/results, security checks, modified files, test evidence and next-phase prerequisites. Never fabricate test success.

---

---

# PROMPT 14 — PTM PDF/ZIP GENERATION, SECURE REPORT JOBS & PRINCIPAL ANALYTICS

**Goal:** Accurate role-safe generated documents and downloadable operational reports.

**Instructions to the agent:**

1. Build a versioned report service for student PTM report, class summary report, individual student PDF, consolidated class PDF and ZIP bundle of authorized student PDFs. Inputs must specify authorized class/section and reporting period, with preserved report snapshot or data version for reproducibility. Source records: enrollment, subject roster, attendance, tests/exams, published results, assignment progress and permitted remarks.
2. Report output should have college-approved identity/logo, student/class, academic period, generation timestamp, date-filter context, actual source-derived mark details, attendance breakdown, recorded teacher remarks and a clear `Not recorded` label for absent data. Do not infer missing scores, fabricate ratings or invent parent comments. Do not include salary, guardian private contact or inappropriate cross-student details in individual PDFs.
3. Enforce secure access: Teacher only for assigned class/subject reporting scope, Clerk/Principal as explicitly granted, Student only own downloadable approved report where enabled. Report jobs require server validation, access-bound storage, short-lived signed/download authorization, safe expiry/deletion and full audit trail. Verify scope again on download, not only at report creation.
4. Provide job queue with statuses Pending/Running/Completed/Failed/Expired, bounded concurrency, resumable safe retries, deduplication, progress UI and partial failure summaries. Do not leak private report files into Next.js public assets or static build outputs. ZIP filenames should be collision-safe and not disclose unnecessary personal identifiers.
5. Create Principal analytics with explicit date filters: attendance trends, published academic performance, fee collections/receivables and verified payroll/expense summaries. Distinguish cash from accrued positions. Use aggregate calculations from actual data and documented formulas.
6. Test PDF content against fixture records, compare totals, validate invalid periods, unauthorized class selection, expired file access, student cross-access, concurrent report requests and failure/retry. Confirm pages print cleanly with multilingual labels where fonts are available and licensed.

**Acceptance:** One correct PDF per eligible student; combined PDF/ZIP includes only permitted records; all missing data plainly labeled; report downloads remain protected and eventually expire; generated documents match underlying records.

---
