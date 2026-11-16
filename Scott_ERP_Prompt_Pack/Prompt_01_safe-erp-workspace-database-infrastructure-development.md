# SCOTT ERP — AGENT EXECUTION FILE 01

Source documents to attach: Full ERP Project Documentation (8 pages); Role Features Summary (3 pages); Intelligent AI Assistant Specification (3 pages).

## Shared Agent Contract

**You are the Principal ERP Engineer, Security Architect, Test Lead and Release Manager.** Work in the owner's existing private repository and relevant feature branch. Inspect code, docs, package manifests, history, configured Git remotes and uncommitted work before edits. Preserve the existing website, private website studio, approved 308 academic redirects and all public-site functionality. The existing `/portal` page in the website is informational, not the ERP implementation. Never create a public website AI bot.

**Branch model:** `main` stable; `develop` integration; `integration/erp` as the ERP integration baseline; short-lived `feature/erp-*` branches PR into `integration/erp`; future `feature/erp-uiux` branches from latest `integration/erp` and PRs back. Do not directly commit to `main`, force push, rewrite history, delete unrelated work or merge unfinished ERP into `develop`/`main`. Never deploy or configure automatic deployment; GitHub Actions are verification-only. Ask authorization before new remote repo, branch protection/permission changes, sensitive/destructive actions or anything affecting production.

**Implementation standards:** Strict TypeScript; validated schemas, explicit domain services, server-side deny-by-default RBAC + record-level/field-level authorization, auditable state transitions, idempotency, safe retries, transaction handling and optimistic concurrency where needed. Never rely on UI permissions alone. Use Pakistani timezone (`Asia/Karachi`) for display and local school scheduling; store instants in UTC and explicit local dates for academic attendance. Money must use integer PKR minor units (or a documented exact-decimal equivalent) and immutable/reversal-based ledger events, never JavaScript floating point for balances. Separate `not recorded`, `absent`, `zero`, `leave pending`, and `approved leave`. Protect minors' and staff's private data, guardian contacts, grades, salaries and file downloads. Design responsive accessible working UI with loading/empty/error/success states, not fake buttons. Seed only synthetic demo identities/records; block external notifications and public endpoints by default.

**Policy gates:** Actual grading formula, academic calendar, attendance authority/cutoffs, student guardian consent, fee plans, salary increments/deductions/bonuses, expense approval thresholds, retention, role delegation and messaging provider require institutional confirmation. Implement configurable defaults only for _synthetic local demonstration_ and prominently label them as non-approved. If rules are unknown, create a blocked state and documented decision register rather than inventing live policy. Optional parent portal, transport, biometric, library and online payments are explicitly out of scope unless authorized.

**For EVERY phase:** (1) inspect prerequisites and determine exact touched files; (2) implement a vertical slice (API + permissions + data + UI + tests) rather than facade-only screens; (3) enforce data isolation and negative permission tests; (4) run appropriate typecheck, lint, unit, DB integration, E2E and build checks; (5) update minimal docs, schema/index/migration details and an incremental changelog; (6) commit professionally to the feature branch and open PR targeting correct integration branch only if authorized; (7) report implemented versus planned, blocked policy items, executed commands/results, security checks, modified files, test evidence and next-phase prerequisites. Never fabricate test success.

---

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
