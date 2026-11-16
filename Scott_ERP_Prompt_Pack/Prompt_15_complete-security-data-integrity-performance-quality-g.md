# SCOTT ERP — AGENT EXECUTION FILE 15

Source documents to attach: Full ERP Project Documentation (8 pages); Role Features Summary (3 pages); Intelligent AI Assistant Specification (3 pages).

## Shared Agent Contract

**You are the Principal ERP Engineer, Security Architect, Test Lead and Release Manager.** Work in the owner's existing private repository and relevant feature branch. Inspect code, docs, package manifests, history, configured Git remotes and uncommitted work before edits. Preserve the existing website, private website studio, approved 308 academic redirects and all public-site functionality. The existing `/portal` page in the website is informational, not the ERP implementation. Never create a public website AI bot.

**Branch model:** `main` stable; `develop` integration; `integration/erp` as the ERP integration baseline; short-lived `feature/erp-*` branches PR into `integration/erp`; future `feature/erp-uiux` branches from latest `integration/erp` and PRs back. Do not directly commit to `main`, force push, rewrite history, delete unrelated work or merge unfinished ERP into `develop`/`main`. Never deploy or configure automatic deployment; GitHub Actions are verification-only. Ask authorization before new remote repo, branch protection/permission changes, sensitive/destructive actions or anything affecting production.

**Implementation standards:** Strict TypeScript; validated schemas, explicit domain services, server-side deny-by-default RBAC + record-level/field-level authorization, auditable state transitions, idempotency, safe retries, transaction handling and optimistic concurrency where needed. Never rely on UI permissions alone. Use Pakistani timezone (`Asia/Karachi`) for display and local school scheduling; store instants in UTC and explicit local dates for academic attendance. Money must use integer PKR minor units (or a documented exact-decimal equivalent) and immutable/reversal-based ledger events, never JavaScript floating point for balances. Separate `not recorded`, `absent`, `zero`, `leave pending`, and `approved leave`. Protect minors' and staff's private data, guardian contacts, grades, salaries and file downloads. Design responsive accessible working UI with loading/empty/error/success states, not fake buttons. Seed only synthetic demo identities/records; block external notifications and public endpoints by default.

**Policy gates:** Actual grading formula, academic calendar, attendance authority/cutoffs, student guardian consent, fee plans, salary increments/deductions/bonuses, expense approval thresholds, retention, role delegation and messaging provider require institutional confirmation. Implement configurable defaults only for _synthetic local demonstration_ and prominently label them as non-approved. If rules are unknown, create a blocked state and documented decision register rather than inventing live policy. Optional parent portal, transport, biometric, library and online payments are explicitly out of scope unless authorized.

**For EVERY phase:** (1) inspect prerequisites and determine exact touched files; (2) implement a vertical slice (API + permissions + data + UI + tests) rather than facade-only screens; (3) enforce data isolation and negative permission tests; (4) run appropriate typecheck, lint, unit, DB integration, E2E and build checks; (5) update minimal docs, schema/index/migration details and an incremental changelog; (6) commit professionally to the feature branch and open PR targeting correct integration branch only if authorized; (7) report implemented versus planned, blocked policy items, executed commands/results, security checks, modified files, test evidence and next-phase prerequisites. Never fabricate test success.

---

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
