# SCOTT ERP — AGENT EXECUTION FILE 16

Source documents to attach: Full ERP Project Documentation (8 pages); Role Features Summary (3 pages); Intelligent AI Assistant Specification (3 pages).

## Shared Agent Contract

**You are the Principal ERP Engineer, Security Architect, Test Lead and Release Manager.** Work in the owner's existing private repository and relevant feature branch. Inspect code, docs, package manifests, history, configured Git remotes and uncommitted work before edits. Preserve the existing website, private website studio, approved 308 academic redirects and all public-site functionality. The existing `/portal` page in the website is informational, not the ERP implementation. Never create a public website AI bot.

**Branch model:** `main` stable; `develop` integration; `integration/erp` as the ERP integration baseline; short-lived `feature/erp-*` branches PR into `integration/erp`; future `feature/erp-uiux` branches from latest `integration/erp` and PRs back. Do not directly commit to `main`, force push, rewrite history, delete unrelated work or merge unfinished ERP into `develop`/`main`. Never deploy or configure automatic deployment; GitHub Actions are verification-only. Ask authorization before new remote repo, branch protection/permission changes, sensitive/destructive actions or anything affecting production.

**Implementation standards:** Strict TypeScript; validated schemas, explicit domain services, server-side deny-by-default RBAC + record-level/field-level authorization, auditable state transitions, idempotency, safe retries, transaction handling and optimistic concurrency where needed. Never rely on UI permissions alone. Use Pakistani timezone (`Asia/Karachi`) for display and local school scheduling; store instants in UTC and explicit local dates for academic attendance. Money must use integer PKR minor units (or a documented exact-decimal equivalent) and immutable/reversal-based ledger events, never JavaScript floating point for balances. Separate `not recorded`, `absent`, `zero`, `leave pending`, and `approved leave`. Protect minors' and staff's private data, guardian contacts, grades, salaries and file downloads. Design responsive accessible working UI with loading/empty/error/success states, not fake buttons. Seed only synthetic demo identities/records; block external notifications and public endpoints by default.

**Policy gates:** Actual grading formula, academic calendar, attendance authority/cutoffs, student guardian consent, fee plans, salary increments/deductions/bonuses, expense approval thresholds, retention, role delegation and messaging provider require institutional confirmation. Implement configurable defaults only for _synthetic local demonstration_ and prominently label them as non-approved. If rules are unknown, create a blocked state and documented decision register rather than inventing live policy. Optional parent portal, transport, biometric, library and online payments are explicitly out of scope unless authorized.

**For EVERY phase:** (1) inspect prerequisites and determine exact touched files; (2) implement a vertical slice (API + permissions + data + UI + tests) rather than facade-only screens; (3) enforce data isolation and negative permission tests; (4) run appropriate typecheck, lint, unit, DB integration, E2E and build checks; (5) update minimal docs, schema/index/migration details and an incremental changelog; (6) commit professionally to the feature branch and open PR targeting correct integration branch only if authorized; (7) report implemented versus planned, blocked policy items, executed commands/results, security checks, modified files, test evidence and next-phase prerequisites. Never fabricate test success.

---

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
