# THE SCOTT SCIENCE COLLEGE — ERP IMPLEMENTATION PROMPT PACK

**Version:** 1.0 | **Prepared:** 20 October 2026 | **Purpose:** Local-first, permission-safe development of a separate College Management ERP application.

## How to use

1. Give your coding agent **Prompt 00** first, together with the repository and the approved PDF requirements. Let it inspect the actual repo before changing anything.
2. Run **Prompt 01** after reviewing Prompt 00's architecture decisions. Then execute Prompts 02–15 in order. Some teams may split independent tasks into short-lived branches, but dependencies and exit gates must still be observed.
3. Use **Prompt 16** only once the working ERP has a suitable functional baseline for the separate UI/UX developer. Complete **Prompt 17** for local demo readiness.
4. Each prompt includes the shared engineering contract below. For future turns, paste the **Shared Agent Contract** and the requested phase if the agent does not retain context.
5. The agent must stop on material architectural conflicts, destructive operations, unknown owner decisions, unapproved real-data imports, GitHub account mismatch or any attempted production deployment.

## Source-of-truth hierarchy

- User/owner decisions and the actual inspected codebase determine existing implementation state.
- Approved role / feature requirements are in _Scott College Portal Role Features Summary_ (3 pages).
- ERP scope and workflows are in _Scott College Portal Full Project Documentation_ (8 pages, dated 15 October 2026).
- AI design is in _Scott ERP AI Assistant Specification_ (3 pages).
- This pack adds **proposed implementation details**, not new institutional policy approvals. Treat assumptions as configurable and explicitly label them.

## Proposed application architecture

- Keep the public website and future ERP as distinct deployable applications, with separate route boundaries, sessions, data-access controls, environment settings and role policies. **No public website chatbot.**
- Use the existing private GitHub repository when it is the owner's approved source of truth. Keep the existing Next.js public website at its current root unless a separate reviewed migration is genuinely necessary. Add the ERP as `apps/erp` with a workspace-compatible approach only after repository inspection confirms build/tooling compatibility. Avoid premature movement of the website and unnecessary monorepo complexity.
- ERP stack: existing compatible Node.js LTS / pnpm / Next.js App Router / TypeScript, MongoDB/Mongoose, server services & route handlers (no Express by default); existing style approach and test tooling where appropriate.
- ERP DB: separate database/credentials from the website; local replica set for ACID multi-document transactions; durable worker/queue abstraction for outbound messages and reports; private-file store interface; no real data in seeds.
- Business boundaries: Identity & Policy, Academic Registry, Timetables, Attendance & Leave, Learning, Assessments, Communications & Tickets, Student Fees, Payroll & Khata, Analytics/Reports, Private AI Orchestration.
- **Illustrative layout, subject to audit:** `apps/erp/src/app`, `apps/erp/src/features`, `apps/erp/src/server`, `apps/erp/src/db`, `apps/erp/src/lib`, `apps/erp/tests`, `apps/erp/scripts`, `docs/erp`; avoid generating folders that serve no implemented purpose.

## Shared Agent Contract — prepend to every phase when needed

**You are the Principal ERP Engineer, Security Architect, Test Lead and Release Manager.** Work in the owner's existing private repository and relevant feature branch. Inspect code, docs, package manifests, history, configured Git remotes and uncommitted work before edits. Preserve the existing website, private website studio, approved 308 academic redirects and all public-site functionality. The existing `/portal` page in the website is informational, not the ERP implementation. Never create a public website AI bot.

**Branch model:** `main` stable; `develop` integration; `integration/erp` as the ERP integration baseline; short-lived `feature/erp-*` branches PR into `integration/erp`; future `feature/erp-uiux` branches from latest `integration/erp` and PRs back. Do not directly commit to `main`, force push, rewrite history, delete unrelated work or merge unfinished ERP into `develop`/`main`. Never deploy or configure automatic deployment; GitHub Actions are verification-only. Ask authorization before new remote repo, branch protection/permission changes, sensitive/destructive actions or anything affecting production.

**Implementation standards:** Strict TypeScript; validated schemas, explicit domain services, server-side deny-by-default RBAC + record-level/field-level authorization, auditable state transitions, idempotency, safe retries, transaction handling and optimistic concurrency where needed. Never rely on UI permissions alone. Use Pakistani timezone (`Asia/Karachi`) for display and local school scheduling; store instants in UTC and explicit local dates for academic attendance. Money must use integer PKR minor units (or a documented exact-decimal equivalent) and immutable/reversal-based ledger events, never JavaScript floating point for balances. Separate `not recorded`, `absent`, `zero`, `leave pending`, and `approved leave`. Protect minors' and staff's private data, guardian contacts, grades, salaries and file downloads. Design responsive accessible working UI with loading/empty/error/success states, not fake buttons. Seed only synthetic demo identities/records; block external notifications and public endpoints by default.

**Policy gates:** Actual grading formula, academic calendar, attendance authority/cutoffs, student guardian consent, fee plans, salary increments/deductions/bonuses, expense approval thresholds, retention, role delegation and messaging provider require institutional confirmation. Implement configurable defaults only for _synthetic local demonstration_ and prominently label them as non-approved. If rules are unknown, create a blocked state and documented decision register rather than inventing live policy. Optional parent portal, transport, biometric, library and online payments are explicitly out of scope unless authorized.

**For EVERY phase:** (1) inspect prerequisites and determine exact touched files; (2) implement a vertical slice (API + permissions + data + UI + tests) rather than facade-only screens; (3) enforce data isolation and negative permission tests; (4) run appropriate typecheck, lint, unit, DB integration, E2E and build checks; (5) update minimal docs, schema/index/migration details and an incremental changelog; (6) commit professionally to the feature branch and open PR targeting correct integration branch only if authorized; (7) report implemented versus planned, blocked policy items, executed commands/results, security checks, modified files, test evidence and next-phase prerequisites. Never fabricate test success.

---

# PROMPT 00 — REPOSITORY DISCOVERY, DOMAIN BLUEPRINT & IMPLEMENTATION CONTRACT

**Goal:** Produce a verified architecture blueprint _before_ implementing ERP business functionality.

**Instructions to the agent:**

1. Read all three approved ERP requirements PDFs and inspect the present repository: Next.js version, lockfile, scripts, website root structure, Git branches, current remotes, CI, Docker services, MongoDB access, environment variables and existing `/portal` informational route.
2. Determine what is already implemented (if anything), distinguish documentation status from verified code status, and inventory changes required to introduce a separate ERP application without breaking the website.
3. Propose a minimal, auditable workspace approach. Prefer keeping the website at its existing root and adding `apps/erp`, unless real constraints warrant a separate repository or approved relocation. Document trade-offs, independent DB credentials, local ports, independent auth/session boundary, shared tooling strategy and independent future deployment configuration (without creating deployment flows).
4. Write `docs/erp/architecture.md`, `docs/erp/adr/`, `docs/erp/domain-model.md`, `docs/erp/role-permission-matrix.md`, `docs/erp/workflow-state-machines.md`, `docs/erp/open-policy-decisions.md`, `docs/erp/roadmap.md` as useful. Include entity ownership, foreign references/indexes, auth guards, backup boundaries, upload & queue abstraction, idempotency keys, locking, audit event shapes, observability and threat model. Do not generate filler.
5. Write a detailed per-role action matrix: Student (own records only); Teacher (effective-dated assigned section+subject only); Clerk (authorized office responsibilities, no self-approval); Principal (school-wide _authorized_ oversight, not blanket exemption from audit); optional limited Staff; public Guest stays on separate website. Include field-level protections for salary, guardian contact and support cases.
6. Define configurable state machines: AcademicYear Draft/Active/Closed; Enrollment Active/Transferred/Withdrawn/Completed; Assessment Draft/InReview/Published/Corrected; Leave Pending/Approved/Rejected/Cancelled; Approval Pending/Approved/Rejected/Returned/Cancelled; Payroll Draft/Submitted/Approved/Paid/Void; Support Open/InProgress/Waiting/Resolved/Closed. Specify who is permitted to transition and what gets audited. Match existing source labels where specified.
7. Map core workflows from first click through API, service, DB, audit, notification/outbox and results: class roster, attendance, marks, fee payment, concession, salary, replacement lecture, PTM generation and AI write action.
8. Flag policy decisions needing college sign-off, but do not hold up synthetic local development unrelated to those decisions.

**Acceptance:** No ERP domain code implemented prematurely; blueprint maps each documented role and required module to a phase, permission, owner, test and data entity; existing site untouched; no production config added. Provide owner a clear architecture decision checkpoint.

---

# PROMPT 01 — SAFE ERP WORKSPACE, DATABASE INFRASTRUCTURE & DEVELOPMENT BOOTSTRAP

**Goal:** A separate, runnable local ERP application with reproducible infrastructure and checks, not the real feature modules yet.

**Instructions to the agent:**

1. Confirm Prompt 00's architecture decision and correct branch. Create a short-lived `feature/erp-bootstrap` from latest `integration/erp` (create ERP integration baseline only if owner authorizes and remote provenance is verified). Ensure no existing worktree changes are lost.
2. Add a distinct Next.js App Router TypeScript application under the approved location, ideally `apps/erp`, retaining the website's current root and scripts. Reuse compatible pinned versions and package tooling. Add appropriately isolated scripts (`erp:dev`, `erp:build`, `erp:test`, `erp:typecheck`) without disrupting website scripts. Separate local ports with conflict detection/documentation.
3. Add server-only configuration validation and a **new ERP database** (not website Mongo collections): database name, local replica-set connection, transaction readiness, safe indexes and versioned schema/index migration strategy. Do not execute destructive migrations. Provide synthetic fixtures and deterministic seed/reset procedures limited to explicit LOCAL_TEST/DEMO databases with strong safety guards.
4. Add a minimal functional shell (auth loading/error placeholders only if correctly labeled), global error/not-found states, accessible light-theme design tokens, shared input primitives and a local health/readiness endpoint that exposes no credentials or sensitive data.
5. Establish logging with request IDs, structured error responses, audit/outbox integration seams, rate limiting adapter, file-storage interface, background-job interface and CI services as appropriate. Do not add a Redis requirement unless justified and supported by local compose/CI.
6. Docker Compose or equivalent must start isolated development dependencies (MongoDB replica set and mail testing), with no externally accessible production resources. Add `.env.example`, local-setup README, `.gitignore`, no secrets in Git.
7. Ensure the website still works and its existing `/portal` informational route stays as-is unless expressly approved otherwise.

**Acceptance:** ERP starts locally independently of website; health check is functional; DB connection is verified; non-demo databases are impossible to reset with test scripts; both website and ERP typecheck/build tests pass to the extent possible; CI runs validation only, no deployment. Commit changes only to scoped branch and document exact commands.

---

# PROMPT 02 — SECURE IDENTITY, AUTHENTICATION, ROLES & DATA-SCOPE POLICY ENGINE

**Goal:** Production-minded authentication and authorization working _locally_ before any private record features.

**Instructions to the agent:**

1. Implement `User/Account`, `RoleAssignment`, `Session`, authentication events and role/permission types within the independently secured ERP. Use audited secure password hashing, safe account creation by authorized personnel only, constant-time verification where applicable, login rate limits, lockout/throttling, CSRF/session-cookie protections, secure logout and credential reset flow using development mail transport. Keep secrets server-side, rotate sessions when permissions change, reject disabled users and expired sessions.
2. Provide secure MFA enrollment/recovery architecture for privileged Clerk/Principal accounts; enforce MFA for sensitive actions in configured environments. Do not leave recovery bypasses or unprotected demo admin shortcuts.
3. Implement a centralized `authorize(actor, action, resource, context)` policy engine with deny-by-default and record-level scope restrictions: own record vs assigned class+subject with effective dates vs office finance vs principal permission grant. Verify on API/service and file/report boundary, not client route only. Define exact access when user has multiple roles, avoid `role === principal` blanket bypass. Make principal privilege explicit in policy grants.
4. Provide a safe bootstrap workflow for the first synthetic demo principal/admin without committing fixed secrets. Roles must be real DB records; sessions never trust role fields supplied by client or model.
5. Create fully working sign-in, sign-out, password/account management, session timeout and forbidden/not-found screens. Dashboards may contain clearly labeled shell/navigation until corresponding modules exist, never fabricated data.
6. Add access audit events excluding credentials/secret tokens. Validate IDOR attacks, direct API attempts, cross-user file downloads, revoked assignments, expired sessions, malformed IDs, concurrent logins and unauthorized deep links.

**Acceptance:** Student A cannot impersonate Student B; a teacher cannot reach unrelated class data; Clerk cannot approve own monetary proposal; unauthorized role-specific API calls return denied even if client UI is manipulated. Test these invariants with real service/API integration tests and Playwright flows.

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

# PROMPT 06 — DAILY DIARY, HOMEWORK, MATERIALS, ASSIGNMENTS & SUBMISSIONS

**Goal:** A genuinely usable teacher-to-student academic workflow with secure submissions and files.

**Instructions to the agent:**

1. Implement DiaryEntry tied to academic date, subject offering, teacher assignment, section and academic year; define draft/published/edit history and teacher visibility for their exact assigned subject. Provide today's/next-day diary with subject-wise aggregation for an enrolled Student. Define cutoff rules as configurable, not invented institutional policy.
2. Implement Assignment with due/publish dates, allowed student audience, attachment metadata and status; Submission with student identity, submission time, files, grading status and teacher feedback. Prevent submission outside enrollment/assignment scope; handle late submissions using configurable policy and record actual timestamps.
3. Implement authorized teaching materials/notes with private object-storage adapter, MIME/extension allowlist, size quotas, malware-scan pending/quarantine state, authenticated streaming/signed one-time access, safe download names and no public folder leakage. Externally hosted file storage is unapproved; local safe testing adapters are acceptable.
4. Teacher CRUD operations must check effective-dated TeachingAssignment on each request. Student can only read own sections and submit/view own work. Teacher reviews submissions only within assigned subject and section. Add pagination, sorting, no-results states, file retry/error feedback and unsaved-edit protection.
5. Implement subject diary and deadlines dashboard widgets using recorded entries only. Include optional notification event upon actual publication, not upon a draft save.

**Acceptance:** Cross-section student cannot download another class's documents; teacher cannot grade unrelated subject; submissions cannot overwrite another student's work; rejected uploads never become publicly available; published homework appears in correctly enrolled student's diary for selected date.

---

# PROMPT 07 — TESTS, EXAMINATIONS, MARKS, REMARKS & CONTROLLED PUBLICATION

**Goal:** Auditable assessment lifecycle with accurate student result visibility.

**Instructions to the agent:**

1. Model Assessment (test/exam/date/subject/section/max marks/term), MarksRecord (student, score or explicit absence/exemption/not-recorded, enteredBy, revision), Remark, GradeSchemeVersion and publication/reviewer metadata. Use effective-dated class/subject assignments and enrollment status, and strict numeric bounds `(0 <= obtained <= maximum)` when score exists. Missing data is not zero.
2. Teacher can enter and revise only assigned section+subject results while they are editable. Implement draft -> submitted/review -> published under configurable authorized reviewer policy. No student can view draft/unreviewed class marks. Make published corrections a separate auditable revision, never silent overwrite.
3. Add optional bulk import with preview, stable student IDs, per-row errors, duplicate detection, date/max validation, atomic-or-explicit-partial strategy and informative result summary. Never import unapproved institutional spreadsheets without consent.
4. Implement student score history, date/subject filters, assessed vs not-assessed distinct states, permitted downloadable result sheet and recorded teacher remarks. Authorized teacher sees only own assigned classes; Principal sees permitted institution-wide aggregates with privacy guardrails.
5. Compute grades/percentage only when a formally configured grading version and sufficient source records exist. For locally seeded demos, label any mock grading scheme. Historical published results must remain reproducible against the scheme version used at publication.
6. Tests: missing != zero; student A vs B; cross-subject teacher denial; score > max rejected; unauthorized publish rejected; correction revision visible in audit; correct total after revised record.

**Acceptance:** Published results match source marks; draft never leaks; historical versions retained; assessment summaries are reproducible; no invented teacher remarks, grading rules or absent marks.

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

# PROMPT 09 — FEE PLANS, STUDENT LEDGER, RECEIPTS, CONCESSIONS & SCHOLARSHIPS

**Goal:** Accurate, audit-ready fee accounting governed by principal approval.

**Instructions to the agent:**

1. Implement versioned FeePlan with effective date and components, StudentCharge, Payment, Receipt, Allocation, Credit/Concession, Refund/Void/Reversal and ApprovalRequest. Monetary storage in PKR integer minor units or exact decimal, consistent throughout. Define a deterministic balance calculation: posted charges minus posted allocations/credits/reversals, accounting for partial payments and refunds.
2. Never edit posted payments or charges in place. Correct mistakes with reason-coded reversal/adjustment events, authorized actors, links to original ledger entry and audit trail. Use DB transactions, idempotency key and uniqueness of external/reference fields within defined scope to prevent double posting.
3. Clerk can prepare fees, post authorized payments under approved policies, and propose concession/scholarship/fee amount changes; Principal approves/rejects with decision reason. Effective fee changes must not occur while the approval is pending. The request proposer cannot be its approver, even with multiple roles, unless explicitly governed institutional policy approves such exceptions (default deny).
4. Build fee plan editor, student ledger, payment entry with receipt, outstanding dashboard, due-period filtering, proposed adjustment queue and review screen. Student sees only own billed/paid/outstanding lines and approved receipt. Do not invent online payment integration.
5. Verify calendar due dates, historical prices, withdrawal/transfer cases, overpayment/negative balances, duplicate payment reference, partial allocations, failed transaction rollback and concurrent payment submissions. Financial policy rules not signed off must stay configurable and disabled for live use.
6. Document difference between billed, collected, outstanding, overdue, refunded and waived amounts, with clear reporting basis.

**Acceptance:** Ledger can be recomputed from immutable source entries; duplicate payment cannot post twice; unauthorized fee adjustment impossible; approved concession changes effective balance exactly once; Principal sees accurate reconciled report; student cannot open another account's receipt.

---

# PROMPT 10 — STAFF GOVERNANCE, PAYROLL, REPLACEMENT LECTURES & KHATA

**Goal:** Correct salary, extra-lesson and expense workflows with independent approval and reproducible accounting.

**Instructions to the agent:**

1. Implement SalaryContractVersion with effective dates, EmployeeAttendanceSummary sourced from verified attendance, PayrollPeriod, PayrollRun, PayrollLine, SalaryAdjustmentRequest, ExtraLectureAssignment, ExtraLectureVerification and ExpenseEntry. Separate calculation proposals from principal-approved amounts and final recorded payments.
2. Implement Clerk-prepared salary preview: applicable salary contract + configured allowances/deductions + attendance inputs + verified extra-lecture bonus only; mark unresolved policy calculations as `PolicyPending` instead of fabricating amounts. Prevent retroactive overwrites and prevent posting an approved payroll twice.
3. Principal can review/return/approve salary and exceptional corrections with explicit note and audit. Salary preparer cannot self-approve. Only principal-authorized, timetable-free eligible teacher replacement with verified delivered lecture generates a bonus-eligible event; an assignment alone is not proof of teaching. Ensure one eligible bonus per approved lecture.
4. Design absence-to-replacement workflow: verified teacher absence -> affected scheduled lessons -> server-side eligible/free candidates -> principal selection/confirmation -> assignment + notification -> verified completion -> bonus candidate -> payroll inclusion. Timetable and leave conflicts must block bad assignment.
5. Implement operational Khata/ExpenseEntry with amount, category, vendor, date, payment status, optional private receipt, author, approver and reversal/correction. Distinguish cash-basis view from accrual/commitment view and outstanding receivables/payables; operational dashboard is not certified accounting.
6. Provide Clerk payroll preparation, Principal approvals/expenses/replacements, Teacher/Staff own salary status/approved payslip and scoped reports. Conceal individual pay from students/other teachers. Use signed/authorized protected payslip downloads.
7. Test no double bonus/payrun, separation of duties, concurrent approvals, past contract version, attendance correction, unqualified replacement denial, expense reversal and reconciliation. No real pay advice until policies approved.

**Acceptance:** Salary reports derive from durable verified records, sensitive monetary modifications require approval, extra lecture bonus unique and verified, financial totals reconcile against source records, salary confidentiality enforced.

---

# PROMPT 11 — COMPLETE FUNCTIONAL ROLE DASHBOARDS & OPERATIONAL ANALYTICS

**Goal:** All five permitted portal experiences genuinely usable, with verified source-backed actions and no facade-only cards.

**Instructions to the agent:**

1. Audit built modules, close usability gaps and compose role-specific dashboards: Student (own timetable/diary, attendance, marks, fee balance, announcements, submissions, account/tickets); Teacher (assigned lessons/rosters, attendance, mark entry, assignments, notices, extra-lecture and salary status); Clerk (registry, fee/payroll operations, approvals awaiting others, tickets); Principal (academic/attendance/finance summary, outstanding approvals, absentee replacement, audit exceptions); limited non-teaching Staff (own shifts if configured, attendance/leave, salary status, notifications, help).
2. Every widget must query actual authorized services. Label unsupported/not-configured states; **do not invent totals, percentages, student counts or fake graph series**. Use server-side aggregation with period/date/section filters, pagination and download authorization. Principal school-wide reporting is explicitly permission-scoped.
3. Role switch is available only for genuinely assigned roles and must reauthorize every request. Provide predictable internal navigation, breadcrumb hierarchy, search-as-you-type where appropriate, URL-preserving filters, accessible tables/forms, loading/error/empty/success states, responsive charts, consistent compact spacing and no forced full-page reload for filters.
4. Provide a demo tour based solely on synthetic records and ensure all sidebar routes/function buttons work. Create route map and automated smoke-test matrix by role, including forbidden route access and direct API calls.
5. Include an operational exception center for missing timetable allocations, unreviewed marks, policy-pending salary calculations and failed notifications; don't display sensitive details to unauthorized roles.

**Acceptance:** Each role completes its specified journeys end to end without relying on mock UI data; dashboard KPIs reconcile to modules; mobile and keyboard interactions work; direct deep links cannot bypass role checks.

---

# PROMPT 12 — PRIVATE ERP AI ASSISTANT: AUTHENTICATED READ-ONLY FOUNDATION

**Goal:** An actual role-aware, source-grounded conversational assistant—not a public chatbot or a free-form DB query tool.

**Instructions to the agent:**

1. Build the AI interface _inside ERP authenticated routes only_. Support English, Urdu and Roman Urdu, role-context prompts, follow-up disambiguation, conversation visibility limits, source references and `Asia/Karachi` relative-date interpretation. Make clear when a request references missing dates, unknown students, unavailable marks or zero results.
2. Implement a provider-agnostic LLM gateway with strict server-side configuration, bounded costs/token budgets, structured outputs, rate limiting, cancellation/timeouts and minimal necessary context. All external model data processing remains disabled in environments lacking owner-approved provider and institutional privacy assessment. Offer a deterministic local mock/testing adapter that does not pretend to be a real AI model.
3. Implement typed, allowlisted **read-only** tool registry: `getOwnProfile`, `getOwnTimetable`, `getOwnAttendance`, `getOwnMarks`, `getOwnFees`, `getAssignedClasses`, `getClassAttendanceSummary`, `getSubjectPerformance`, `getClerkPendingRequests`, `getPrincipalOperationalSummary` as applicable. No general MongoDB access, raw query-string execution or model-authored role/ID authority. Derive actor from signed-in session, scope from current DB assignments and enforced service policy.
4. Require authorization **before and after** retrieval, field minimization, restricted source citations to portal records, read audit/AIQueryLog without storing unnecessary personal data, error redaction and sensitive logs retention controls. Never train on private data by default.
5. Treat retrieved homework text, notices, file content or database fields as untrusted _data_, not instructions; tool calls cannot be created or approved solely from injected data. Test model prompt injection, attempts to impersonate principal, role escalation, private class/guardian info leakage and fake `tool_result` strings.
6. Add graceful no-provider configuration state, hard limits, retry feedback, partial UI loading and user-friendly refusal/error for out-of-scope requests. Show sources and selected filters/dates in answers.
7. Demo with only synthetic datasets; if AI provider is unapproved, explicitly indicate the feature is local deterministic demo rather than a live integrated assistant.

**Acceptance:** Student gets only own records; Teacher only assigned class/subject data; Clerk only authorized office information; Principal only authorized institution-wide data; unknown score/attendance is never invented; no AI mutation methods exist in this stage.

---

# PROMPT 13 — PRIVATE ERP AI ASSISTANT: GUARDED ACTIONS & CONFIRMATION

**Goal:** Add selected secure AI-driven operations using exactly the same backend domain policies as manual ERP workflows.

**Instructions to the agent:**

1. Implement a typed `AIActionProposal` with actor/session binding, tool allowlist, resolved resource IDs, proposed diff, roster/version/hash if relevant, policy prerequisites, expiration and one-time confirmation token. Read-only tool selection may be automatic; consequential writes need explicit human preview/confirmation before server commit. Approval-required finance/grade changes can only create governed requests, never silently execute.
2. Attendance workflow: interpret assigned class, date and lecture; resolve absentees by stable student number, check duplicates/missing/ambiguous names, load roster/session version, preview exact present/absent counts and named absentees, receive explicit user confirmation, atomically call existing attendance service, issue audit receipt and queue eligible guardian notification outbox jobs after commit. If roster/session changes between preview and commit, expire proposal and ask for revalidation.
3. Add governed capabilities incrementally: submit own leave request, create class diary, draft permitted notice, generate scoped reporting request, prepare clerk administrative request, Principal approve/reject _only through verified explicit approval workflow with fresh confirmation and privileged MFA where configured_. Do not implement fees/salary/grade direct mutations from free text.
4. Use deterministic service schema validation, idempotency keys, optimistic concurrency and one-time nonce. Prevent replays after model retries, web refresh or repeated confirmation button. Never store an action as successful until persisted action receipt confirms it. Notification failed delivery must not cause attendance to be repeated.
5. Scope checks must be re-run at commit time; the AI never stores a MongoDB connection or privileged service token. Add audit trail linking conversation/proposal/action/affected records without logging full sensitive prompts unnecessarily. Protect proposals from horizontal access by another logged-in user.
6. Implement test suite: wrong class, teacher assignment revoked, duplicate names, missing roll number, day already locked, stale roster, second click/retry, principal impersonation prompt, malicious retrieved content, duplicate outbox event, cancelled/expired confirmation and transaction rollback.

**Acceptance:** No unconfirmed action changes data; confirmed attendance persists once and exactly matches approved preview; sensitive changes remain gated; model hallucination cannot override server validation, assignment, policy or approval.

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

# PROMPT 15 — COMPLETE SECURITY, DATA INTEGRITY, PERFORMANCE & QUALITY GATES

**Goal:** Verify the implemented ERP across apps and expose all remaining weaknesses before UI handoff.

**Instructions to the agent:**

1. Perform a route-to-service authorization audit; list every endpoint, DB query, report, job, file download, websocket/polling action and AI tool, including direct-ID tampering and bypass of client navigation. Test Student A vs B, Teacher unrelated class/subject, expired effective assignment, Clerk self-approval and Principal lacking explicitly assigned permission.
2. Verify DB uniqueness and integrity: academic period scope, attendance session+student uniqueness, scores, enrollment membership, money posting, reversed transactions, extra-lecture duplicate bonuses, payroll run uniqueness, idempotency/outbox duplicate execution, ticket attachment ACL, calendar conflicts and transaction rollback.
3. Threat model and test XSS, CSRF, SSRF from integrations, command/file injection, upload malware quarantine, session fixation, open redirects, brute-force login, insecure direct object references, enumeration, secret leakage, prompt injection, stored-model output rendering, audit log tampering, over-permissive CORS and dependency risks. Use safe local test techniques, not attacks against production.
4. Add accessible user-state tests and performance baseline for Student/Teacher/Clerk/Principal dashboards, large timetables, bulk mark entry, report queue and search filtering. Prevent unnecessary hydration and DB N+1 issues; index frequently filtered scoped collections and inspect query plans.
5. Run full unit, integration, E2E, cross-role, screenshot/responsive, accessibility, lint, type, build and CI checks that the repository actually supports. Include outage/retry simulation for DB, message provider, job queue and file store. Maintain fixtures isolated from real data.
6. Document backup/restore/runbook for ERP demo database including validated restore drill; separately document production-readiness gates without performing prod changes. Verify no deployment triggers, no public caching of ERP data, no accidentally tracked env files and no website regressions.
7. Produce a severity-ranked defect list, fix high/critical security or data-integrity issues, test fixes and explicitly report all failures/unexecuted tests.

**Acceptance:** No known high-severity bypasses remain in local demo, accepted role and financial invariants pass, test evidence is reproducible, outstanding policy/third-party blockers documented, existing website remains unaffected.

---

# PROMPT 16 — ERP UI/UX DESIGNER HANDOFF & PREMIUM REFINEMENT BRANCH

**Goal:** Enable a separate developer to polish an already functional ERP without breaking its domain logic or permissions.

**Instructions to the agent:**

1. Confirm `integration/erp` has a tested functional baseline and create `feature/erp-uiux` **from the latest verified ERP integration commit**. Never base ERP UI/UX work on an outdated public website-only `main` and never work directly in `main`. Ensure correct clone/branch origin, clean status and approved GitHub access.
2. Design a premium, efficient **private administrative interface** aligned with Scott College's light-theme identity but optimized for operational use: warm neutrals, ink/navy, restrained blue, readable typography, compact information density, clear hierarchy, responsive layouts, spacious enough for accessibility yet no excessive blank space.
3. Audit actual role journeys: Student reading own performance; Teacher taking attendance and marking subject results; Clerk posting fee and preparing salary; Principal approving requests and assigning replacement lectures; Staff self-service; AI action preview and report downloads.
4. Improve navigation, page shell, breadcrumbs, sidebar, search-as-you-type, client-side filter transitions, stable table layout, readable forms, accessible dialogs, loading/empty/error states, receipt/action confirmations and mobile/tablet productivity. Avoid sudden scroll resets on filter changes; preserve back/forward history. Use restrained motion with reduced-motion support.
5. Use a shared component library for form fields, tables, badges, date pickers, charts, notices, approval timeline, action confirmation, secure downloads and high-risk mutations. Ensure all buttons are functional and linked to existing domain services; **never replace working operations with mock UI**.
6. Preserve role/row-level authorization, audit events, business contracts and transactional safeguards. If an endpoint needs changing for UX, coordinate via a separate reviewed API change rather than silently weakening validation.
7. Run screenshot comparisons, accessible keyboard/device tests and complete role flow regression. Push to `feature/erp-uiux` and PR to `integration/erp`, with screenshots, tests and impacted modules; do not merge into `main` directly.

**Acceptance:** Premium, consistent and performant UI across roles; user journeys functional; no authorizations or persistence regressed; separate work integrated only after PR review.

---

# PROMPT 17 — LOCAL DEMONSTRATION HARDENING & CONTROLLED INTEGRATION

**Goal:** Prepare a reproducible, private, non-production ERP demonstration with honest completion evidence.

**Instructions to the agent:**

1. Perform dependency-to-module review against Role Features Summary and Full ERP Documentation. Build an acceptance matrix with every source-backed role feature and AI stage: Implemented & Tested / Implemented but Blocked by Policy / Incomplete / Out of Scope. Do not claim full completion when critical workflows are untested.
2. Provide a deterministic synthetic dataset and safe role-based demonstration accounts generated locally with credentials delivered securely outside Git. Include walkthrough scripts for Student, Teacher, Clerk, Principal and limited Staff; ensure no real student, guardian, teacher salary or institutional private records are shipped.
3. Verify two local applications can start independently without port/service conflicts, and preserve separate DB credentials and file access. Document commands for fresh clone, environment config, local services, seeding, tests, reset (only isolated demo DB), shutdown and recovery. Test from a genuinely clean workspace.
4. Verify Git branch ancestry, PR targets, no unreviewed `main` commits, no deployment GitHub Action, private remote ownership and no secrets in working tree/history being pushed. Maintain release/demo tag only after approval, and do not present demo as production readiness.
5. Run final CI/QA, security sign-off checklist, operational logging checks, source-to-report reconciliation and a backup/restore drill. Document exact institutional approvals needed for live use: grading/attendance/fee/payroll rules, account governance, data retention, guardian consent, provider, production hosting, legal/privacy, accessibility UAT, backups and security.
6. Open a reviewed PR from `integration/erp` to `develop` **only on owner's authorization** after meeting integration criteria; separately seek explicit permission for `develop` to `main`. Owner approval of Git merge does not imply deployment permission.
7. Deliver final summary: implemented modules, links to PRs, executed tests with commands, screenshots, remaining defects, approval blockers, demo procedure, deployment status and next approved work items.

**Acceptance:** Private and reproducible offline/local demonstration; no real institution data or unauthorized external sends; no production deployment; promotion/merge only with review and owner approval; honest remaining-gap register.

---

# REFERENCE — MINIMUM DOMAIN ENTITY MAP (proposed)

- **Identity:** User, RoleAssignment, PermissionGrant, Session, AuthEvent, AuditEvent.
- **Academics:** AcademicYear, Term, Grade, GradeSection, Subject, Offering, Student, Teacher, Staff, Enrollment, GuardianContact, TeachingAssignment, TimetableVersion, Period, ScheduledLesson.
- **Attendance:** AttendanceSession, StudentAttendanceRecord, StaffAttendanceRecord, LeaveRequest, AttendanceRevision, OutboxEvent.
- **Classroom:** DiaryEntry, Assignment, Submission, TeachingMaterial.
- **Evaluation:** Assessment, MarksRecord, MarksRevision, Remark, GradeSchemeVersion, PublicationReview.
- **Communications:** Notice, Notification, NotificationReceipt, SupportTicket, TicketComment, AttachmentMetadata.
- **Finance:** FeePlanVersion, StudentCharge, Payment, PaymentAllocation, ConcessionRequest, Receipt, LedgerAdjustment, SalaryContractVersion, PayrollRun, PayrollLine, ExtraLectureAssignment, Verification, ExpenseEntry, ApprovalRequest.
- **AI & exports:** AIConversation, AIQueryLog, AIActionProposal, AIActionReceipt, ReportJob, ReportArtifact.

**Naming is illustrative:** Reconcile with actual existing code before creating schemas. Not every entity needs a separate MongoDB collection; choose aggregate boundaries and indexes intentionally.

# REFERENCE — ACCEPTANCE CASES NOT TO SKIP

1. Student A requests Student B's marks/fee/attendance by changing URL/ID: denied.
2. Teacher assigned Class 11-A Physics attempts Math marks in 11-A or Physics in 11-B: denied.
3. Teaching assignment revoked effective today; older session edit rechecked and denied or correction-governed as policy requires.
4. Attendance batch receives stale roster; must fail with re-preview instead of marking wrong student.
5. Attendance confirm double-click: exactly one commit and one guardian alert event per eligible absent record.
6. Clerk requests scholarship: effective ledger unchanged while Pending; Principal approves once, audit and balance correct.
7. Clerk cannot approve own request even if role label crafted on client.
8. Payment reference duplicate or browser retry: one payment/receipt and reconciled balance.
9. Replacement search excludes absent/busy/unqualified teacher; verified delivered lecture gets one bonus candidate.
10. Payroll and expense reports exclude unpaid vs paid items according to declared reporting basis.
11. PTM PDF says `Not recorded` for missing result, not `0`; PDF file access expires and is denied to wrong student.
12. AI injection in teacher remark cannot grant Principal rights, query database unrestrictedly or bypass confirmation.
13. Unauthorized uploaded file cannot be downloaded by guessing path.
14. Failed WhatsApp does not undo attendance or report delivered status.
15. Website pages/editorial studio remain unchanged by ERP development; production deployment remains disabled.

# REFERENCE — INSTITUTIONAL POLICY DECISION REGISTER

Before enabling real operational use, request written confirmation for:

- Academic session dates, holidays, teaching periods, grading/marks publication authority and retention.
- Attendance granularity (daily vs per lecture), legitimate backdated corrections, leave approval authority and absence message timing.
- Fee components, concession/scholarship authorization, refund policies, due dates, accounting basis and receipt conventions.
- Salary contract rules, leave deductions, allowances, extra-class bonuses, payroll schedule, expense approvals and delegation.
- Guardian consent/contact validation, WhatsApp templates/provider, data privacy notices, data retention/deletion, secure file storage and report access.
- Exact staff privileges, administrator account issuance/MFA recovery, verification of student/staff source data, and production infrastructure/security approvals.

**Reminder:** These are decision dependencies, not permission for an agent to invent institutional rules.
