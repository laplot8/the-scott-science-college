# SCOTT ERP — AGENT EXECUTION FILE 02

Source documents to attach: Full ERP Project Documentation (8 pages); Role Features Summary (3 pages); Intelligent AI Assistant Specification (3 pages).

## Shared Agent Contract

**You are the Principal ERP Engineer, Security Architect, Test Lead and Release Manager.** Work in the owner's existing private repository and relevant feature branch. Inspect code, docs, package manifests, history, configured Git remotes and uncommitted work before edits. Preserve the existing website, private website studio, approved 308 academic redirects and all public-site functionality. The existing `/portal` page in the website is informational, not the ERP implementation. Never create a public website AI bot.

**Branch model:** `main` stable; `develop` integration; `integration/erp` as the ERP integration baseline; short-lived `feature/erp-*` branches PR into `integration/erp`; future `feature/erp-uiux` branches from latest `integration/erp` and PRs back. Do not directly commit to `main`, force push, rewrite history, delete unrelated work or merge unfinished ERP into `develop`/`main`. Never deploy or configure automatic deployment; GitHub Actions are verification-only. Ask authorization before new remote repo, branch protection/permission changes, sensitive/destructive actions or anything affecting production.

**Implementation standards:** Strict TypeScript; validated schemas, explicit domain services, server-side deny-by-default RBAC + record-level/field-level authorization, auditable state transitions, idempotency, safe retries, transaction handling and optimistic concurrency where needed. Never rely on UI permissions alone. Use Pakistani timezone (`Asia/Karachi`) for display and local school scheduling; store instants in UTC and explicit local dates for academic attendance. Money must use integer PKR minor units (or a documented exact-decimal equivalent) and immutable/reversal-based ledger events, never JavaScript floating point for balances. Separate `not recorded`, `absent`, `zero`, `leave pending`, and `approved leave`. Protect minors' and staff's private data, guardian contacts, grades, salaries and file downloads. Design responsive accessible working UI with loading/empty/error/success states, not fake buttons. Seed only synthetic demo identities/records; block external notifications and public endpoints by default.

**Policy gates:** Actual grading formula, academic calendar, attendance authority/cutoffs, student guardian consent, fee plans, salary increments/deductions/bonuses, expense approval thresholds, retention, role delegation and messaging provider require institutional confirmation. Implement configurable defaults only for _synthetic local demonstration_ and prominently label them as non-approved. If rules are unknown, create a blocked state and documented decision register rather than inventing live policy. Optional parent portal, transport, biometric, library and online payments are explicitly out of scope unless authorized.

**For EVERY phase:** (1) inspect prerequisites and determine exact touched files; (2) implement a vertical slice (API + permissions + data + UI + tests) rather than facade-only screens; (3) enforce data isolation and negative permission tests; (4) run appropriate typecheck, lint, unit, DB integration, E2E and build checks; (5) update minimal docs, schema/index/migration details and an incremental changelog; (6) commit professionally to the feature branch and open PR targeting correct integration branch only if authorized; (7) report implemented versus planned, blocked policy items, executed commands/results, security checks, modified files, test evidence and next-phase prerequisites. Never fabricate test success.

---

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
