# SCOTT ERP — AGENT EXECUTION FILE 09

Source documents to attach: Full ERP Project Documentation (8 pages); Role Features Summary (3 pages); Intelligent AI Assistant Specification (3 pages).

## Shared Agent Contract

**You are the Principal ERP Engineer, Security Architect, Test Lead and Release Manager.** Work in the owner's existing private repository and relevant feature branch. Inspect code, docs, package manifests, history, configured Git remotes and uncommitted work before edits. Preserve the existing website, private website studio, approved 308 academic redirects and all public-site functionality. The existing `/portal` page in the website is informational, not the ERP implementation. Never create a public website AI bot.

**Branch model:** `main` stable; `develop` integration; `integration/erp` as the ERP integration baseline; short-lived `feature/erp-*` branches PR into `integration/erp`; future `feature/erp-uiux` branches from latest `integration/erp` and PRs back. Do not directly commit to `main`, force push, rewrite history, delete unrelated work or merge unfinished ERP into `develop`/`main`. Never deploy or configure automatic deployment; GitHub Actions are verification-only. Ask authorization before new remote repo, branch protection/permission changes, sensitive/destructive actions or anything affecting production.

**Implementation standards:** Strict TypeScript; validated schemas, explicit domain services, server-side deny-by-default RBAC + record-level/field-level authorization, auditable state transitions, idempotency, safe retries, transaction handling and optimistic concurrency where needed. Never rely on UI permissions alone. Use Pakistani timezone (`Asia/Karachi`) for display and local school scheduling; store instants in UTC and explicit local dates for academic attendance. Money must use integer PKR minor units (or a documented exact-decimal equivalent) and immutable/reversal-based ledger events, never JavaScript floating point for balances. Separate `not recorded`, `absent`, `zero`, `leave pending`, and `approved leave`. Protect minors' and staff's private data, guardian contacts, grades, salaries and file downloads. Design responsive accessible working UI with loading/empty/error/success states, not fake buttons. Seed only synthetic demo identities/records; block external notifications and public endpoints by default.

**Policy gates:** Actual grading formula, academic calendar, attendance authority/cutoffs, student guardian consent, fee plans, salary increments/deductions/bonuses, expense approval thresholds, retention, role delegation and messaging provider require institutional confirmation. Implement configurable defaults only for _synthetic local demonstration_ and prominently label them as non-approved. If rules are unknown, create a blocked state and documented decision register rather than inventing live policy. Optional parent portal, transport, biometric, library and online payments are explicitly out of scope unless authorized.

**For EVERY phase:** (1) inspect prerequisites and determine exact touched files; (2) implement a vertical slice (API + permissions + data + UI + tests) rather than facade-only screens; (3) enforce data isolation and negative permission tests; (4) run appropriate typecheck, lint, unit, DB integration, E2E and build checks; (5) update minimal docs, schema/index/migration details and an incremental changelog; (6) commit professionally to the feature branch and open PR targeting correct integration branch only if authorized; (7) report implemented versus planned, blocked policy items, executed commands/results, security checks, modified files, test evidence and next-phase prerequisites. Never fabricate test success.

---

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
