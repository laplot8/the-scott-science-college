# SCOTT ERP — AGENT EXECUTION FILE 03

Source documents to attach: Full ERP Project Documentation (8 pages); Role Features Summary (3 pages); Intelligent AI Assistant Specification (3 pages).

## Shared Agent Contract

**You are the Principal ERP Engineer, Security Architect, Test Lead and Release Manager.** Work in the owner's existing private repository and relevant feature branch. Inspect code, docs, package manifests, history, configured Git remotes and uncommitted work before edits. Preserve the existing website, private website studio, approved 308 academic redirects and all public-site functionality. The existing `/portal` page in the website is informational, not the ERP implementation. Never create a public website AI bot.

**Branch model:** `main` stable; `develop` integration; `integration/erp` as the ERP integration baseline; short-lived `feature/erp-*` branches PR into `integration/erp`; future `feature/erp-uiux` branches from latest `integration/erp` and PRs back. Do not directly commit to `main`, force push, rewrite history, delete unrelated work or merge unfinished ERP into `develop`/`main`. Never deploy or configure automatic deployment; GitHub Actions are verification-only. Ask authorization before new remote repo, branch protection/permission changes, sensitive/destructive actions or anything affecting production.

**Implementation standards:** Strict TypeScript; validated schemas, explicit domain services, server-side deny-by-default RBAC + record-level/field-level authorization, auditable state transitions, idempotency, safe retries, transaction handling and optimistic concurrency where needed. Never rely on UI permissions alone. Use Pakistani timezone (`Asia/Karachi`) for display and local school scheduling; store instants in UTC and explicit local dates for academic attendance. Money must use integer PKR minor units (or a documented exact-decimal equivalent) and immutable/reversal-based ledger events, never JavaScript floating point for balances. Separate `not recorded`, `absent`, `zero`, `leave pending`, and `approved leave`. Protect minors' and staff's private data, guardian contacts, grades, salaries and file downloads. Design responsive accessible working UI with loading/empty/error/success states, not fake buttons. Seed only synthetic demo identities/records; block external notifications and public endpoints by default.

**Policy gates:** Actual grading formula, academic calendar, attendance authority/cutoffs, student guardian consent, fee plans, salary increments/deductions/bonuses, expense approval thresholds, retention, role delegation and messaging provider require institutional confirmation. Implement configurable defaults only for _synthetic local demonstration_ and prominently label them as non-approved. If rules are unknown, create a blocked state and documented decision register rather than inventing live policy. Optional parent portal, transport, biometric, library and online payments are explicitly out of scope unless authorized.

**For EVERY phase:** (1) inspect prerequisites and determine exact touched files; (2) implement a vertical slice (API + permissions + data + UI + tests) rather than facade-only screens; (3) enforce data isolation and negative permission tests; (4) run appropriate typecheck, lint, unit, DB integration, E2E and build checks; (5) update minimal docs, schema/index/migration details and an incremental changelog; (6) commit professionally to the feature branch and open PR targeting correct integration branch only if authorized; (7) report implemented versus planned, blocked policy items, executed commands/results, security checks, modified files, test evidence and next-phase prerequisites. Never fabricate test success.

---

---

# PROMPT 03 — ACADEMIC REGISTRY, ENROLLMENT, STUDENT/TEACHER/STAFF RECORDS

**Goal:** Implement the verified master-data backbone required by all dependent modules.

**Instructions to the agent:**

1. Build AcademicYear, Term, Grade, GradeSection, Subject, ClassSubjectOffering, Student, Enrollment, Teacher, Staff, GuardianContact and controlled registry relationship models. Where programs and sections need separate concepts, model explicitly. Use unique student numbers, institutional IDs, active/closed academic periods and source provenance. Avoid copying public website program records as authoritative ERP enrollments.
2. Design enrollment as effective-dated membership to academic year/section, preserving transfer/withdrawal history and avoiding destructive overwrites. Determine class roster from eligible active enrollment on requested date. Track subject offerings and assigned teachers with effective date ranges. Enforce assignment eligibility and prevent overlapping/conflicting active mappings.
3. Provide authorized Clerk/Principal registry CRUD and search; Teacher may only view minimal allocated students; Students only view own profile. Implement safe pagination, server-side filtering and PII-redacted field selectors. For guardians, store consent scope/status separately from contact details; do not send messages yet.
4. Make profile changes and status transitions auditable with who/when/before/after/reason. Protect record deletion; prefer deactivate/archive or explicit policy-governed correction.
5. Build useful basic registry screens, CSV/template import _preview only_ until approved: row-level validation, exact duplicate detection, no overwrites, dry-run and safe rollback/report. Real data imports require explicit approval.
6. Provide fixture sets for at least two sections, overlapping name examples and transfer dates to test isolation, without real students or phone numbers.

**Acceptance:** Stable roster correctness for dates and transfers; no duplicate IDs; invalid reference/overlap rejected; role-restricted read/update; synthetic import previews accurately report rejected records; source and history retained. All DB tests use isolated demo/test databases.

---
