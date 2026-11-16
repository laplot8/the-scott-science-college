# SCOTT ERP — AGENT EXECUTION FILE 05

Source documents to attach: Full ERP Project Documentation (8 pages); Role Features Summary (3 pages); Intelligent AI Assistant Specification (3 pages).

## Shared Agent Contract

**You are the Principal ERP Engineer, Security Architect, Test Lead and Release Manager.** Work in the owner's existing private repository and relevant feature branch. Inspect code, docs, package manifests, history, configured Git remotes and uncommitted work before edits. Preserve the existing website, private website studio, approved 308 academic redirects and all public-site functionality. The existing `/portal` page in the website is informational, not the ERP implementation. Never create a public website AI bot.

**Branch model:** `main` stable; `develop` integration; `integration/erp` as the ERP integration baseline; short-lived `feature/erp-*` branches PR into `integration/erp`; future `feature/erp-uiux` branches from latest `integration/erp` and PRs back. Do not directly commit to `main`, force push, rewrite history, delete unrelated work or merge unfinished ERP into `develop`/`main`. Never deploy or configure automatic deployment; GitHub Actions are verification-only. Ask authorization before new remote repo, branch protection/permission changes, sensitive/destructive actions or anything affecting production.

**Implementation standards:** Strict TypeScript; validated schemas, explicit domain services, server-side deny-by-default RBAC + record-level/field-level authorization, auditable state transitions, idempotency, safe retries, transaction handling and optimistic concurrency where needed. Never rely on UI permissions alone. Use Pakistani timezone (`Asia/Karachi`) for display and local school scheduling; store instants in UTC and explicit local dates for academic attendance. Money must use integer PKR minor units (or a documented exact-decimal equivalent) and immutable/reversal-based ledger events, never JavaScript floating point for balances. Separate `not recorded`, `absent`, `zero`, `leave pending`, and `approved leave`. Protect minors' and staff's private data, guardian contacts, grades, salaries and file downloads. Design responsive accessible working UI with loading/empty/error/success states, not fake buttons. Seed only synthetic demo identities/records; block external notifications and public endpoints by default.

**Policy gates:** Actual grading formula, academic calendar, attendance authority/cutoffs, student guardian consent, fee plans, salary increments/deductions/bonuses, expense approval thresholds, retention, role delegation and messaging provider require institutional confirmation. Implement configurable defaults only for _synthetic local demonstration_ and prominently label them as non-approved. If rules are unknown, create a blocked state and documented decision register rather than inventing live policy. Optional parent portal, transport, biometric, library and online payments are explicitly out of scope unless authorized.

**For EVERY phase:** (1) inspect prerequisites and determine exact touched files; (2) implement a vertical slice (API + permissions + data + UI + tests) rather than facade-only screens; (3) enforce data isolation and negative permission tests; (4) run appropriate typecheck, lint, unit, DB integration, E2E and build checks; (5) update minimal docs, schema/index/migration details and an incremental changelog; (6) commit professionally to the feature branch and open PR targeting correct integration branch only if authorized; (7) report implemented versus planned, blocked policy items, executed commands/results, security checks, modified files, test evidence and next-phase prerequisites. Never fabricate test success.

---

---

# PROMPT 05 — STUDENT, TEACHER & STAFF ATTENDANCE; LEAVE; CORRECTION WORKFLOWS

**Goal:** Source-backed, safe attendance with clear absent/present/approved leave states and durable histories.

**Instructions to the agent:**

1. Define AttendanceSession for academic day and/or scheduled subject period (configurable from institution decision), Enrollment-based roster snapshot, StudentAttendanceRecord with unique `(sessionId, studentId)`, TeacherAttendanceRecord/StaffAttendanceRecord as separate scopes, LeaveRequest and append-only correction revisions.
2. Teachers may submit attendance only for live assigned session/section/subject. Resolve roster from enrollment at effective date. Use proper status `Present`, `Absent`, `Leave` (only after approved leave) and explicit `NotRecorded` separately; never silently classify pending leave as approved. Include present/absent counts and total eligible students.
3. Implement the batch operation 'all present except selected absent roll numbers' with server roster resolution, ambiguity checks, review preview, explicit confirmation, idempotency key, version precondition/optimistic lock, atomic write and one audit receipt. Reject duplicate names, invalid IDs, inactive enrollments, locked sessions and ambiguous periods. Do not allow staff/teacher to overwrite another teacher's attendance by client payload.
4. Implement leave requests, review/approve/reject, evidence handling, overlap validation, and historical audit. Policy governs self-report vs institutional verification for employee attendance and backdated corrections.
5. On confirmed absences, emit **outbox events** for future guardian alert integration, but do not send WhatsApp until approved template/provider/consent configuration is present. Teacher absence produces principal in-app alert events and pending replacement-analysis events.
6. Provide Teacher attendance entry and Student personal attendance screens, authorized Principal monitoring, and Staff personal attendance view with robust empty/loading/error states. Add concurrency/duplicate-save/correction tests.

**Acceptance:** Unauthorized teacher denied; batch attendance saves exactly once; no partially committed roster; backdated edits always audited and role/policy gated; guardian delivery never shown as sent merely because database write succeeded; students cannot see classmates' attendance.

---
