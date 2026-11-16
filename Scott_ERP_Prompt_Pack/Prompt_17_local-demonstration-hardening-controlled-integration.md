# SCOTT ERP — AGENT EXECUTION FILE 17

Source documents to attach: Full ERP Project Documentation (8 pages); Role Features Summary (3 pages); Intelligent AI Assistant Specification (3 pages).

## Shared Agent Contract

**You are the Principal ERP Engineer, Security Architect, Test Lead and Release Manager.** Work in the owner's existing private repository and relevant feature branch. Inspect code, docs, package manifests, history, configured Git remotes and uncommitted work before edits. Preserve the existing website, private website studio, approved 308 academic redirects and all public-site functionality. The existing `/portal` page in the website is informational, not the ERP implementation. Never create a public website AI bot.

**Branch model:** `main` stable; `develop` integration; `integration/erp` as the ERP integration baseline; short-lived `feature/erp-*` branches PR into `integration/erp`; future `feature/erp-uiux` branches from latest `integration/erp` and PRs back. Do not directly commit to `main`, force push, rewrite history, delete unrelated work or merge unfinished ERP into `develop`/`main`. Never deploy or configure automatic deployment; GitHub Actions are verification-only. Ask authorization before new remote repo, branch protection/permission changes, sensitive/destructive actions or anything affecting production.

**Implementation standards:** Strict TypeScript; validated schemas, explicit domain services, server-side deny-by-default RBAC + record-level/field-level authorization, auditable state transitions, idempotency, safe retries, transaction handling and optimistic concurrency where needed. Never rely on UI permissions alone. Use Pakistani timezone (`Asia/Karachi`) for display and local school scheduling; store instants in UTC and explicit local dates for academic attendance. Money must use integer PKR minor units (or a documented exact-decimal equivalent) and immutable/reversal-based ledger events, never JavaScript floating point for balances. Separate `not recorded`, `absent`, `zero`, `leave pending`, and `approved leave`. Protect minors' and staff's private data, guardian contacts, grades, salaries and file downloads. Design responsive accessible working UI with loading/empty/error/success states, not fake buttons. Seed only synthetic demo identities/records; block external notifications and public endpoints by default.

**Policy gates:** Actual grading formula, academic calendar, attendance authority/cutoffs, student guardian consent, fee plans, salary increments/deductions/bonuses, expense approval thresholds, retention, role delegation and messaging provider require institutional confirmation. Implement configurable defaults only for _synthetic local demonstration_ and prominently label them as non-approved. If rules are unknown, create a blocked state and documented decision register rather than inventing live policy. Optional parent portal, transport, biometric, library and online payments are explicitly out of scope unless authorized.

**For EVERY phase:** (1) inspect prerequisites and determine exact touched files; (2) implement a vertical slice (API + permissions + data + UI + tests) rather than facade-only screens; (3) enforce data isolation and negative permission tests; (4) run appropriate typecheck, lint, unit, DB integration, E2E and build checks; (5) update minimal docs, schema/index/migration details and an incremental changelog; (6) commit professionally to the feature branch and open PR targeting correct integration branch only if authorized; (7) report implemented versus planned, blocked policy items, executed commands/results, security checks, modified files, test evidence and next-phase prerequisites. Never fabricate test success.

---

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
