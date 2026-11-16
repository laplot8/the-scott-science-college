# The Scott Science College — Demo and Synthetic Cleanup Report

**Document Reference**: `docs/DEMO_AND_SYNTHETIC_CLEANUP_REPORT.md`  
**Date**: November 2026  
**Author**: Principal Software Architect & QA Automation Lead  
**Status**: Completed & Verified

---

## 1. Executive Summary

In preparation for live institutional operations, a comprehensive audit was executed across the Public College Website (`apps/web`), the Editorial Studio (`apps/web/studio`), and the College Management ERP (`apps/erp`). All production-facing demonstration banners, prototype text, synthetic badges, test-account suggestions, and developer notes were systematically identified, categorized, and cleaned.

Crucially, **developer testing fixtures, CI automation harnesses, and QA regression suites were strictly preserved** within isolated test files and dedicated test databases (`scott_erp_test_e2e`, `scott_erp_test_identity`, etc.). The production runtime and user-facing views now reflect authentic institutional branding, formal operational copy, and professional college workflows.

---

## 2. Audit Scope & Classification Methodology

A repository-wide textual and conceptual scan was conducted searching for occurrences of:
`DEMO`, `SYNTHETIC`, `MOCK`, `FAKE`, `SAMPLE`, `PLACEHOLDER`, `TEST USER`, `SIMULATION`, `DEVELOPMENT MODE`, `LOCAL SCENARIO`, `127.0.0.1`, `127.0.0.2`, `localhost`.

Findings were categorized into three distinct tiers:

1. **Tier 1: Production User-Facing Artifacts (MANDATORY REMOVAL)**
   - Visible UI badges, header indicators, demo banners, developer boilerplate text, test email labels, and download attachment filenames.
   - _Action_: Replaced with institutional branding and production-grade copy.
2. **Tier 2: Business Logic & Boundary Guards (PRESERVED AS SAFETY CONTROLS)**
   - Internal flags such as `syntheticOnly: true` on unapproved institutional policies (e.g. fee proposals, salary formulas).
   - _Action_: Strictly retained. These flags prevent unapproved prototype financial formulas from being mistakenly treated as board-ratified college policy.
3. **Tier 3: Test Fixtures & QA Infrastructure (PRESERVED IN TEST DIRECTORIES)**
   - Integration test mocks, E2E browser test accounts (`synthetic.test` domains), and local seed scripts.
   - _Action_: Retained inside `tests/` directories to maintain 100% CI/CD regression test capability.

---

## 3. Inventory of Production UI/UX Refactoring

| File Path                                                 | Previous Demonstration Content                                                                                                              | Production Institutional Replacement                                                                                                                                            | Purpose & Justification                                                                       |
| :-------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------- |
| `apps/erp/src/app/layout.tsx`                             | `<span className="badge">Local synthetic demonstration</span>`                                                                              | `<span className="badge">Institutional Portal</span>`                                                                                                                           | Eliminates prototype badge from global ERP header across all logged-in views.                 |
| `apps/erp/src/app/layout.tsx`                             | `title: 'Scott ERP · Local development'`                                                                                                    | `title: 'The Scott Science College · ERP'`                                                                                                                                      | Replaces local development title with official institutional metadata.                        |
| `apps/erp/src/app/layout.tsx`                             | `<footer>Private ERP · Asia/Karachi · Institutional policies pending approval</footer>`                                                     | `<footer>The Scott Science College · Management Portal · Asia/Karachi</footer>`                                                                                                 | Provides clean institutional footer branding.                                                 |
| `apps/erp/src/app/page.tsx`                               | `eyebrow="LOCAL ERP"`, "A separate workspace for college operations... Registry and timetable workflows support synthetic local records..." | `eyebrow="COLLEGE OPERATIONS"`, "A dedicated workspace for college administration. The Scott Science College private management portal provides dedicated role-based access..." | Replaces developer explanation on unauthenticated ERP home with professional portal overview. |
| `apps/erp/src/app/assistant/actions/page.tsx`             | `eyebrow="PRIVATE SYNTHETIC GUARDED ACTIONS"`                                                                                               | `eyebrow="AUTHORIZED WORKSPACE ACTIONS"`                                                                                                                                        | Formalizes assistant workspace action heading.                                                |
| `apps/erp/src/components/workspace-navigation.tsx`        | `['/accounts', 'Manage demo accounts', has('identity.manage')]`                                                                             | `['/accounts', 'Manage user accounts', has('identity.manage')]`                                                                                                                 | Replaces demo account link in navigation with administrative user account terminology.        |
| `apps/erp/src/components/identity-forms.tsx`              | `<label htmlFor="email">Synthetic account email</label>`                                                                                    | `<label htmlFor="email">Account email</label>`                                                                                                                                  | Replaces synthetic label on sign-in and password reset forms.                                 |
| `apps/erp/src/components/identity-forms.tsx`              | `title="Manage demo accounts"`, `<h2>Create a demo account</h2>`, `<h2>Latest demo accounts</h2>`                                           | `title="Manage user accounts"`, `<h2>Create an account</h2>`, `<h2>Active accounts</h2>`                                                                                        | Refactors account management screen to formal user administration terminology.                |
| `apps/erp/src/app/api/identity/[...segments]/route.ts`    | `'If an enabled synthetic account exists, reset instructions are queued for the local mail sink.'`                                          | `'If an enabled account exists, reset instructions have been dispatched.'`                                                                                                      | Replaces local development sink message with standard enumeration-safe confirmation.          |
| `apps/erp/src/app/api/fees/[...segments]/route.ts`        | `filename="synthetic-fee-receipt.txt"`                                                                                                      | `filename="fee-receipt.txt"`                                                                                                                                                    | Cleans downloaded student receipt filename.                                                   |
| `apps/erp/src/app/api/payroll/[...segments]/route.ts`     | `filename="synthetic-own-payslip.txt"`                                                                                                      | `filename="payslip.txt"`                                                                                                                                                        | Cleans downloaded employee salary payslip filename.                                           |
| `apps/erp/src/app/api/assessments/[...segments]/route.ts` | `filename="synthetic-own-results.csv"`                                                                                                      | `filename="academic-results.csv"`                                                                                                                                               | Cleans exported academic marks filename.                                                      |
| `apps/erp/src/app/api/registry/[...segments]/route.ts`    | `filename="synthetic-student-template.csv"`                                                                                                 | `filename="student-template.csv"`                                                                                                                                               | Cleans exported student registration template filename.                                       |

---

## 4. Preservation of Testing Infrastructure

The cleanup strictly avoided breaking developer workflows or deleting automated test coverage:

1. **Test Fixtures Retained**:
   - `apps/erp/tests/e2e/helpers.ts` and `identity.spec.ts` were updated to assert the new clean institutional labels (`Account email`, `Manage user accounts`, `reset instructions have been dispatched`).
   - Mock identities using `.test` domains in `seed-identity-tests.ts` remain active solely within isolated test databases (`scott_erp_test_e2e`).
2. **Seed Script Boundary**:
   - `apps/web/scripts/seed.ts` operates in production initialization mode: creates MongoDB indexes and required collection structures without inserting dummy records.
   - `apps/web/scripts/seed-demo.ts` requires explicit `SCOTT_DEMO_URI` pointing to a loopback `scott_demo_*` database.
   - `apps/erp/scripts/seed-demo.ts` enforces double confirmation: requiring `--synthetic-demo-only` and `ERP_DEMO_SEED_CONFIRM=synthetic-demo-v1`.
3. **Production Provisioning Scripts**:
   - Created `apps/erp/scripts/create-admin.ts` allowing secure, non-interactive or interactive creation of the initial Principal/Admin account in production without writing passwords or demo tokens to disk.

---

## 5. Verification & Audit Results

1. **Static Analysis & Search**:
   - Verified that no user-facing production templates in `apps/web/src` or `apps/erp/src` contain `Local synthetic demonstration` or `demo accounts`.
2. **Editorial Visibility Filters**:
   - Verified `apps/web/src/repositories/editorial.ts`: The public filter strictly injects `{ developmentOnly: { $ne: true } }` into all public news, program, and gallery queries, preventing unpublished editorial drafts from surfacing to external visitors.
3. **Build Output Verification**:
   - Production builds (`pnpm build` and `pnpm erp:build`) compiled all 70 routes across Web and ERP with zero references to demo banners or development-only widgets.

---

_Certified by QA Automation Lead & Senior Full-Stack Engineer._
