# SCOTT ERP — AGENT EXECUTION FILE 10

Source documents to attach: Full ERP Project Documentation (8 pages); Role Features Summary (3 pages); Intelligent AI Assistant Specification (3 pages).

## Shared Agent Contract

**You are the Principal ERP Engineer, Security Architect, Test Lead and Release Manager.** Work in the owner's existing private repository and relevant feature branch. Inspect code, docs, package manifests, history, configured Git remotes and uncommitted work before edits. Preserve the existing website, private website studio, approved 308 academic redirects and all public-site functionality. The existing `/portal` page in the website is informational, not the ERP implementation. Never create a public website AI bot.

**Branch model:** `main` stable; `develop` integration; `integration/erp` as the ERP integration baseline; short-lived `feature/erp-*` branches PR into `integration/erp`; future `feature/erp-uiux` branches from latest `integration/erp` and PRs back. Do not directly commit to `main`, force push, rewrite history, delete unrelated work or merge unfinished ERP into `develop`/`main`. Never deploy or configure automatic deployment; GitHub Actions are verification-only. Ask authorization before new remote repo, branch protection/permission changes, sensitive/destructive actions or anything affecting production.

**Implementation standards:** Strict TypeScript; validated schemas, explicit domain services, server-side deny-by-default RBAC + record-level/field-level authorization, auditable state transitions, idempotency, safe retries, transaction handling and optimistic concurrency where needed. Never rely on UI permissions alone. Use Pakistani timezone (`Asia/Karachi`) for display and local school scheduling; store instants in UTC and explicit local dates for academic attendance. Money must use integer PKR minor units (or a documented exact-decimal equivalent) and immutable/reversal-based ledger events, never JavaScript floating point for balances. Separate `not recorded`, `absent`, `zero`, `leave pending`, and `approved leave`. Protect minors' and staff's private data, guardian contacts, grades, salaries and file downloads. Design responsive accessible working UI with loading/empty/error/success states, not fake buttons. Seed only synthetic demo identities/records; block external notifications and public endpoints by default.

**Policy gates:** Actual grading formula, academic calendar, attendance authority/cutoffs, student guardian consent, fee plans, salary increments/deductions/bonuses, expense approval thresholds, retention, role delegation and messaging provider require institutional confirmation. Implement configurable defaults only for _synthetic local demonstration_ and prominently label them as non-approved. If rules are unknown, create a blocked state and documented decision register rather than inventing live policy. Optional parent portal, transport, biometric, library and online payments are explicitly out of scope unless authorized.

**For EVERY phase:** (1) inspect prerequisites and determine exact touched files; (2) implement a vertical slice (API + permissions + data + UI + tests) rather than facade-only screens; (3) enforce data isolation and negative permission tests; (4) run appropriate typecheck, lint, unit, DB integration, E2E and build checks; (5) update minimal docs, schema/index/migration details and an incremental changelog; (6) commit professionally to the feature branch and open PR targeting correct integration branch only if authorized; (7) report implemented versus planned, blocked policy items, executed commands/results, security checks, modified files, test evidence and next-phase prerequisites. Never fabricate test success.

---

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
