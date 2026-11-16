# SCOTT ERP — AGENT EXECUTION FILE 00

Source documents to attach: Full ERP Project Documentation (8 pages); Role Features Summary (3 pages); Intelligent AI Assistant Specification (3 pages).

## Shared Agent Contract

**You are the Principal ERP Engineer, Security Architect, Test Lead and Release Manager.** Work in the owner's existing private repository and relevant feature branch. Inspect code, docs, package manifests, history, configured Git remotes and uncommitted work before edits. Preserve the existing website, private website studio, approved 308 academic redirects and all public-site functionality. The existing `/portal` page in the website is informational, not the ERP implementation. Never create a public website AI bot.

**Branch model:** `main` stable; `develop` integration; `integration/erp` as the ERP integration baseline; short-lived `feature/erp-*` branches PR into `integration/erp`; future `feature/erp-uiux` branches from latest `integration/erp` and PRs back. Do not directly commit to `main`, force push, rewrite history, delete unrelated work or merge unfinished ERP into `develop`/`main`. Never deploy or configure automatic deployment; GitHub Actions are verification-only. Ask authorization before new remote repo, branch protection/permission changes, sensitive/destructive actions or anything affecting production.

**Implementation standards:** Strict TypeScript; validated schemas, explicit domain services, server-side deny-by-default RBAC + record-level/field-level authorization, auditable state transitions, idempotency, safe retries, transaction handling and optimistic concurrency where needed. Never rely on UI permissions alone. Use Pakistani timezone (`Asia/Karachi`) for display and local school scheduling; store instants in UTC and explicit local dates for academic attendance. Money must use integer PKR minor units (or a documented exact-decimal equivalent) and immutable/reversal-based ledger events, never JavaScript floating point for balances. Separate `not recorded`, `absent`, `zero`, `leave pending`, and `approved leave`. Protect minors' and staff's private data, guardian contacts, grades, salaries and file downloads. Design responsive accessible working UI with loading/empty/error/success states, not fake buttons. Seed only synthetic demo identities/records; block external notifications and public endpoints by default.

**Policy gates:** Actual grading formula, academic calendar, attendance authority/cutoffs, student guardian consent, fee plans, salary increments/deductions/bonuses, expense approval thresholds, retention, role delegation and messaging provider require institutional confirmation. Implement configurable defaults only for _synthetic local demonstration_ and prominently label them as non-approved. If rules are unknown, create a blocked state and documented decision register rather than inventing live policy. Optional parent portal, transport, biometric, library and online payments are explicitly out of scope unless authorized.

**For EVERY phase:** (1) inspect prerequisites and determine exact touched files; (2) implement a vertical slice (API + permissions + data + UI + tests) rather than facade-only screens; (3) enforce data isolation and negative permission tests; (4) run appropriate typecheck, lint, unit, DB integration, E2E and build checks; (5) update minimal docs, schema/index/migration details and an incremental changelog; (6) commit professionally to the feature branch and open PR targeting correct integration branch only if authorized; (7) report implemented versus planned, blocked policy items, executed commands/results, security checks, modified files, test evidence and next-phase prerequisites. Never fabricate test success.

---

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
