# SCOTT ERP — AGENT EXECUTION FILE 04

Source documents to attach: Full ERP Project Documentation (8 pages); Role Features Summary (3 pages); Intelligent AI Assistant Specification (3 pages).

## Shared Agent Contract

**You are the Principal ERP Engineer, Security Architect, Test Lead and Release Manager.** Work in the owner's existing private repository and relevant feature branch. Inspect code, docs, package manifests, history, configured Git remotes and uncommitted work before edits. Preserve the existing website, private website studio, approved 308 academic redirects and all public-site functionality. The existing `/portal` page in the website is informational, not the ERP implementation. Never create a public website AI bot.

**Branch model:** `main` stable; `develop` integration; `integration/erp` as the ERP integration baseline; short-lived `feature/erp-*` branches PR into `integration/erp`; future `feature/erp-uiux` branches from latest `integration/erp` and PRs back. Do not directly commit to `main`, force push, rewrite history, delete unrelated work or merge unfinished ERP into `develop`/`main`. Never deploy or configure automatic deployment; GitHub Actions are verification-only. Ask authorization before new remote repo, branch protection/permission changes, sensitive/destructive actions or anything affecting production.

**Implementation standards:** Strict TypeScript; validated schemas, explicit domain services, server-side deny-by-default RBAC + record-level/field-level authorization, auditable state transitions, idempotency, safe retries, transaction handling and optimistic concurrency where needed. Never rely on UI permissions alone. Use Pakistani timezone (`Asia/Karachi`) for display and local school scheduling; store instants in UTC and explicit local dates for academic attendance. Money must use integer PKR minor units (or a documented exact-decimal equivalent) and immutable/reversal-based ledger events, never JavaScript floating point for balances. Separate `not recorded`, `absent`, `zero`, `leave pending`, and `approved leave`. Protect minors' and staff's private data, guardian contacts, grades, salaries and file downloads. Design responsive accessible working UI with loading/empty/error/success states, not fake buttons. Seed only synthetic demo identities/records; block external notifications and public endpoints by default.

**Policy gates:** Actual grading formula, academic calendar, attendance authority/cutoffs, student guardian consent, fee plans, salary increments/deductions/bonuses, expense approval thresholds, retention, role delegation and messaging provider require institutional confirmation. Implement configurable defaults only for _synthetic local demonstration_ and prominently label them as non-approved. If rules are unknown, create a blocked state and documented decision register rather than inventing live policy. Optional parent portal, transport, biometric, library and online payments are explicitly out of scope unless authorized.

**For EVERY phase:** (1) inspect prerequisites and determine exact touched files; (2) implement a vertical slice (API + permissions + data + UI + tests) rather than facade-only screens; (3) enforce data isolation and negative permission tests; (4) run appropriate typecheck, lint, unit, DB integration, E2E and build checks; (5) update minimal docs, schema/index/migration details and an incremental changelog; (6) commit professionally to the feature branch and open PR targeting correct integration branch only if authorized; (7) report implemented versus planned, blocked policy items, executed commands/results, security checks, modified files, test evidence and next-phase prerequisites. Never fabricate test success.

---

---

# PROMPT 04 — TEACHING ASSIGNMENTS, CLASS TIMETABLES & RESOURCE CONFLICTS

**Goal:** Accurate scheduled lessons underpin attendance, diary, replacements and pay.

**Instructions to the agent:**

1. Define Period, SchoolDayCalendar, Room (if relevant), TeachingAssignment, TimetableVersion and ScheduledLesson/Occurrence. Link to academic year, section, subject, teacher, day/date, period, room and effective dates. Keep draft vs published timetable versions; make prior published versions available historically.
2. Check teacher conflicts, section/room collisions, inactive assignment, closed academic year, holidays, insufficient eligibility or bad time ranges. Do not infer a missing teacher's qualification; use explicit verified eligibility/assignment rules.
3. Provide authorized timetable editor and publish/revert workflow. Principal or delegated scheduler manages publishing; Teacher views own schedule/allocations, Student views own section schedule, Clerk sees allowed operational views.
4. Provide `availableReplacementTeachers(section, period, date, subject)` as a _read-only_ scoped domain service for later payroll/replacement workflows. Exclude busy, absent, unavailable and unqualified teachers, with transparent reasons; no assignment occurs in this phase.
5. Implement role-safe filters and calendar/weekly views, printable schedules, loading/empty/error states and timezone correctness around academic local dates.

**Acceptance:** No simultaneous teacher/section collision in published schedules; historical schedules preserved; student sees only enrolled section; teacher cannot edit others' schedule; availability service correctly excludes conflicts and date-dependent assignments.

---
