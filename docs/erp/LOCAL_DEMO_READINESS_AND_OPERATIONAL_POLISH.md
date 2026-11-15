# Local functional-demo readiness and operational UI refinement

30 October 2026. Isolated Portal checkout, `feature/erp-portal-premium-uiux`, unchanged HEAD `75900ea185aab525dd23b568df43042b4b560ca7`.

## Outcome — functional runtime blocked, actual frontend improvements implemented

**There is no newly running authenticated/database-backed demo and no verified functional URL to hand over.** No database was created, connected, migrated or seeded. Port 4706 was not started. The accepted synthetic 4705 preview remains the earlier in-memory bundle; it is not evidence of backend functionality and was not refreshed or altered.

The safe frontend portion is implemented in the real ERP application: one shared Source Sans 3 system, readable/wrapping controls, less competing dashboard navigation and a measured 12px separation between adjacent Teacher actions. All underlying services/handlers/grants remain unchanged. Unit/static/build, original presentation regressions and the new layout checks passed. This report separates those results from unavailable authenticated acceptance.

## Phase A — actual architecture and safe runtime investigation

The backend is **Next.js App Router route handlers and server services**, with **Mongoose 9.11.2 / MongoDB**, transactions, versioned additive migrations, per-collection runtime privileges, independent migrator/operator identities, audit/outbox/idempotency and private file services. There is no separate Express, PostgreSQL or Prisma backend. Real frontend reads/actions use the existing `useDomainView` / `domainApi` pipeline to `/api/<module>/…`; intercepted component DTOs are a separate test facility.

Inspected actual configuration, database readiness, `local.mjs`, `infra.mjs`, `server.mjs`, bootstrap/seed facilities, unit boundary cases, role/service modules, current reports and acceptance matrix. The original seed creates eight synthetic identities through legitimate audited identity operations, real ordinary login/MFA sessions and transactional business services. Principal/reviewer and Clerk require MFA. It does not auto-complete financial approval or fabricate paid payroll.

Read-only findings on this ARM64 Mac:

- `mongod` / `mongosh` are installed; actual mongod version is **8.0.34**. No compatibility assumption or upgrade follows from its presence. The existing guide references tested MongoDB 8.3; a selected guest version still needs validation.
- No Docker, Colima, Lima, Podman, OrbStack, Apple container CLI, Tart, vfkit, Multipass or QEMU executable was found in PATH, and no corresponding virtualization application was found in the inspected Applications directory. This is discovery of the available environment, not a claim about every possible filesystem location.
- Mailpit is not available in PATH. No approved new guest, `.local/erp` infrastructure state or application `.env.local` exists in this checkout.
- The ERP's unchanged config requires MongoDB **127.0.0.1:27028**, replica set **scottErpLocal**, runtime user **erp_runtime**, matching ERP database/authSource and mode/name constraints. It allows only HTTPS **127.0.0.2:3443/3444**, Mailpit 127.0.0.2:1035 and external sends/AI disabled. The server wrapper independently refuses different origins.
- Mac loopback inspection showed 127.0.0.1, not a provisioned 127.0.0.2 alias. No interface, trust certificate, firewall or privileged runtime change was made.

**Consequently the existing setup is unsafe to run on this Mac:** it deliberately targets the protected website MongoDB port, and alternate 27029/4706 environment values fail existing guards. No occupied/free-port observation authorizes that protected target. Added negative unit tests prove an alternate database port and plain HTTP 4706 origin are refused before connection/startup. The previously unapproved portability patch was not applied, and no environment-only bypass, URI rewrite, session proxy or production backdoor was introduced.

## Phase B/C — exact remaining isolation and provisioning requirements

The preferred safe continuation is a newly authorized ARM64 Linux guest/container namespace with its own loopback, fresh disk and auditable ownership. Keep original ERP database and origin guards inside that guest. Do not forward any Mac protected port, reuse owner data, copy a private maintenance receipt or adopt an unknown service. Provision compatible MongoDB/authenticated replica set and Mailpit only inside the guest.

Before the first write, a dedicated launcher must fail closed unless it verifies the guest identity, owner, fresh dedicated data/file paths, a unique demo identifier/marker, guest-local host/port, exact database identity, distinct fresh runtime/migrator credentials and absence of retained/foreign data. Refuse missing/ambiguous/shared/remote targets. Do not add those checks around an unverified host target and then assume isolation. A marker alone is not proof. No new provisioning script is represented as tested or safe here because that guest does not yet exist.

A browser ingress/origin plan is also required: simply forwarding the existing HTTPS app as HTTP 4706 would violate its origin and secure-session assumptions. Verify an exact authorized loopback TLS/origin approach, or inspect the unchanged ERP using a browser inside the isolated guest. Do not rewrite Origin, disable CSRF, bypass MFA or install a system trust exception silently. Installing a host runtime or expanding origin/database guards needs separately reviewed authorization; none was done.

Only after those prerequisites pass:

1. Verify the new target with independent identity/process/path/network evidence; save secrets only in ignored owner-restricted guest files.
2. Run existing additive migrations and new-environment identity bootstrap **inside that guest only**. Never execute the current native setup against the Mac protected port.
3. Run the existing additive versioned synthetic seed through its confirmation/CLI/mode guards. Repeating a completed seed must retain credentials/history. Use the current legitimate MFA enrollment flow; do not publish secrets or shared default passwords.
4. Extend the manageable synthetic scenario through existing authorized services: additional teachers/students/sections/assignments, timetable/attendance, published learning and submissions, independently reviewed assessment/release and reports. Keep exact source relationships and date/cutoff rules.
5. Fee/payment and payroll examples require ordinary proposal, different authorized approval, verified sources, exact units, idempotency, immutable audit history and actual paid/unpaid semantics. The original seed deliberately leaves a pending fee proposal and no payroll; component screenshots do not create those records. Never insert finalized financial rows or forge approvals to fill a demo.
6. Verify persisted reads/writes and rejection/rollback, role/direct-route denials, receipts/payslips/reports and all authenticated suites against this exact candidate before handing over a URL.

There is no current demo database identifier, credential packet or reset target. Ignored `.local/functional-demo-refinement-20261030/DEMO_ACCESS_STATUS.md` records that blocked status; it contains no usable account credentials. **No reset/drop/truncate command is provided or executed.** Once a genuine dedicated target exists, a separately reviewed target-specific backup/reset plan must refuse every other identity/path; normal restart must reuse its data, not reseed it.

## Actual functionality matrix

“Implemented” below means inspected existing source and historical coverage, not a fresh database-backed pass. Current-candidate authenticated/runtime status is blocked for every row.

| Role/module           | Existing source capability                                                                            | Fresh safe local evidence                                                                                        | Remaining real acceptance                                                                                                                                                                                                                                                                   |
| --------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Principal             | Grant-filtered dashboard, registry, attendance/academic review, finance approvals and reports.        | Real shell/dashboard components, filters, exception table, navigation and dialogs exercised synthetically.       | Real login/MFA, source-backed reconciliation, review/report jobs and denials.                                                                                                                                                                                                               |
| Teacher               | Assigned timetable, learning create/revise/publish, attendance and assessment workflow with cutoffs.  | Timetable/diary/homework components and original mutation payload/error tests; open draft forms at six widths.   | Guest-seeded assignments, persisted allowed actions, independent release and true assignment/cutoff denials.                                                                                                                                                                                |
| Student               | Own timetable/published learning, own draft/submission/review, released results.                      | Own-view fixtures, exact zero/missing states, filters, history and intercepted rejection.                        | Authenticated ownership/enrollment/deadlines, persisted submissions and actual released downloads.                                                                                                                                                                                          |
| Clerk                 | Registry/search/selection, exact fee ledgers, independent proposals/approval, receipts and reversals. | Similar-name lookup, selection, complete amounts/source IDs, confirmation/cancel and intercepted rejection.      | Real synthetic financial transaction/audit/reconciliation and receipt content in guest only.                                                                                                                                                                                                |
| Staff                 | Own profile, employee attendance/leave, approved salary/payslips, participant messages/support.       | All actual components, default own profile, full salary sources, leave focus/error, reply and attachment states. | Real own-record denials, persisted leave, approved payroll/payment history, downloads and message delivery.                                                                                                                                                                                 |
| Reports/AI/other gaps | Existing guarded PDF/ZIP reports and limited deterministic tools.                                     | Source/build checked; no newly authenticated report generation.                                                  | Numeric assignment gradebook, Staff shift roster, full applicability/payment classification, partial refunds, XLSX/voice and some AI write tools remain incomplete per the existing acceptance matrix. Production file scanning/provider/institutional policies also remain separate gates. |

No unsupported module was manufactured. A truthful blocked/error state is retained instead of fake successful saves. Historical acceptance rows do not certify current database behavior.

## Actual UI/UX changes

### One operational font and clear hierarchy

Added `operational-polish.css` after accepted styles. It reuses the existing licensed Source Sans 3 bytes/400–700 range with normal local swap loading. Root/shell, all role bodies/headings, navigation, controls, labels, tables and dialogs now share the UI family. Existing role styles and Source Serif assets remain intact; their heading font choices are overridden by this last scoped operational layer. No font download, new library or public website change.

A restrained sans hierarchy, readable 16px controls, 14px labels, 15px body guidance, consistent line height/weights, neutral cards and tabular amounts improve scanning. Long text/identifiers wrap, flex/grid items may shrink correctly, buttons keep at least 44px targets and bounded natural wrapping. Tables retain real scrolling/headers/captions; overflow was not hidden to conceal content. Dialogs retain scrollable viewport bounds, semantics and original focus/confirmation behavior.

### Simpler task discovery

When a source-authorized task set exceeds five journeys, four primary choices lead and secondary destinations remain in a native **More tasks** disclosure. Account/security stays directly reachable. Principal's available registry/attendance/fees journeys are ordered early. Unknown authorized destinations remain. Student/Clerk critical ordering and shorter Teacher/Staff sets remain. No server catalogue, grant or destination changed; the server still decides authority.

Native Enter/Space/open/closed/focus behavior is verified. This is deliberate presentation ordering/disclosure, not deletion of tasks or a new permission. Exact routes/label meaning are preserved.

### Specific spacing correction and honest overlap result

Visual review identified **zero vertical separation** between Teacher “Apply publication transition” and “View edit history”. Hash-verified original-source replay measured 0px at 320/360/390/768/1024/1440. The final CSS supplies **12px at every width**, with a regression asserting at least 8px. The buttons were touching, not overlapping hit areas. No behavioral form change was made.

The covered baseline fixtures did **not** establish other visible overlapping/clipped buttons. Initial measurement incorrectly included hidden closed-disclosure descendants; it was corrected and opened draft forms tested explicitly. Do not report that instrumentation artifact as an application defect. Final measurements cover 285 states with no visible button intersection or clipping, and only Source Sans 3 in checked operational typography. This does not prove every unseeded authenticated module/state is visually perfect.

## Before/after screenshots and geometry

Actual app components and exact accepted source were captured before edits. All evidence is private/ignored, explicitly synthetic/no-authentication, using sandboxed Chrome, DPR 1 and the same 960px viewport height. Earlier Phase 6 evidence/source hashes remain. These are not screenshots of a working database-backed ERP.

| Role      | 390px                                                                                                                                                                               | 1440px                                                                                                                                                                                |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Principal | [before](../../.local/functional-demo-refinement-20261030/before/final/principal-390.png) → [after](../../.local/functional-demo-refinement-20261030/after/final/principal-390.png) | [before](../../.local/functional-demo-refinement-20261030/before/final/principal-1440.png) → [after](../../.local/functional-demo-refinement-20261030/after/final/principal-1440.png) |
| Teacher   | [before](../../.local/functional-demo-refinement-20261030/before/final/teacher-390.png) → [after](../../.local/functional-demo-refinement-20261030/after/final/teacher-390.png)     | [before](../../.local/functional-demo-refinement-20261030/before/final/teacher-1440.png) → [after](../../.local/functional-demo-refinement-20261030/after/final/teacher-1440.png)     |
| Student   | [before](../../.local/functional-demo-refinement-20261030/before/final/student-390.png) → [after](../../.local/functional-demo-refinement-20261030/after/final/student-390.png)     | [before](../../.local/functional-demo-refinement-20261030/before/final/student-1440.png) → [after](../../.local/functional-demo-refinement-20261030/after/final/student-1440.png)     |
| Clerk     | [before](../../.local/functional-demo-refinement-20261030/before/final/clerk-390.png) → [after](../../.local/functional-demo-refinement-20261030/after/final/clerk-390.png)         | [before](../../.local/functional-demo-refinement-20261030/before/final/clerk-1440.png) → [after](../../.local/functional-demo-refinement-20261030/after/final/clerk-1440.png)         |
| Staff     | [before](../../.local/functional-demo-refinement-20261030/before/final/staff-390.png) → [after](../../.local/functional-demo-refinement-20261030/after/final/staff-390.png)         | [before](../../.local/functional-demo-refinement-20261030/before/final/staff-1440.png) → [after](../../.local/functional-demo-refinement-20261030/after/final/staff-1440.png)         |

Affected workflow evidence: [Teacher form before](../../.local/functional-demo-refinement-20261030/spacing-before/homework-1440.png) → [after](../../.local/functional-demo-refinement-20261030/after/teacher/homework-1440.png); [opened draft before](../../.local/functional-demo-refinement-20261030/spacing-before/edit-open-390.png) → [after](../../.local/functional-demo-refinement-20261030/after/teacher/edit-open-390.png); [Clerk confirmation](../../.local/functional-demo-refinement-20261030/after/clerk/payment-confirmation-390.png); [Principal extra tasks](../../.local/functional-demo-refinement-20261030/after/final/principal-more-tasks-390.png). Six-width captures, tables, focus and state evidence are retained alongside these examples.

| Role      | Width | First meaningful task Y before → after | Page height before → after | Final scrollWidth |
| --------- | ----- | -------------------------------------- | -------------------------- | ----------------- |
| Principal | 390   | 638.91 → 632.27                        | 2529 → 2549                | 390               |
| Principal | 1440  | 496.83 → 495.98                        | 1784 → 1842                | 1440              |
| Teacher   | 390   | 673.56 → 644.27                        | 3698 → 3756                | 390               |
| Teacher   | 1440  | 531.48 → 507.98                        | 2417 → 2446                | 1440              |
| Student   | 390   | 648.72 → 622.02                        | 4222 → 4180                | 390               |
| Student   | 1440  | 500.25 → 488.86                        | 2433 → 2482                | 1440              |
| Clerk     | 390   | 651.94 → 640.27                        | 2246 → 2288                | 390               |
| Clerk     | 1440  | 509.86 → 503.98                        | 1730 → 1789                | 1440              |
| Staff     | 390   | 655.94 → 644.27                        | 2347 → 2426                | 390               |
| Staff     | 1440  | 513.86 → 507.98                        | 1684 → 1729                | 1440              |

First task access generally improves, while readable labels/full records can make some pages taller. The Student mobile example becomes shorter; desktop and other roles do not universally shrink. No source facts, money, history or required forms were hidden to optimize a screenshot. Financial task hierarchy and readability are the goals, not a universal performance/height claim.

## Fresh commands and actual outcomes

Use the approved project-local Node 24.22.1 and existing pinned pnpm 11.25.0 tools; retained Next.js/eslint-config-next 16.4.3, React/DOM 19.3.0, manifests and lockfile are unchanged. No installation or dependency upgrade was performed.

| Check                                  | Command / result                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full ERP unit/security                 | From apps/erp: `node node_modules/vitest/vitest.mjs run tests/unit`: **169 tests / 24 files passed**, nine new task/boundary cases. Existing seed CLI refusal unit cases stop in LOCAL_TEST before any database connection; no seed operation was applied.                                                                                                                                                              |
| Type/static                            | ERP `next typegen`, `tsc --noEmit`, `eslint . --max-warnings 0`: passed, zero warnings.                                                                                                                                                                                                                                                                                                                                 |
| Formatting                             | Root pinned Prettier `--check .`: passed; only new/modified scope formatted.                                                                                                                                                                                                                                                                                                                                            |
| Policies                               | `scripts/check-public-assets.mjs`, `scripts/audit-repository.mjs`, `scripts/validate-ci.mjs`: passed. These are local checks, not remote CI execution.                                                                                                                                                                                                                                                                  |
| Native production build                | ERP `node node_modules/next/dist/bin/next build`: passed, unchanged Turbopack; no server activation.                                                                                                                                                                                                                                                                                                                    |
| Seven retained suites + focused checks | `node apps/erp/tests/presentation/operational-review.mjs --component-only --evidence .local/<new-private-evidence-folder>`: all passed. Original maintained harnesses/assertions unchanged; private copies only redirect evidence and add measurements/cases.                                                                                                                                                           |
| Axe                                    | Phase1 20, Teacher 30, Simple-first 40, Student 42, Clerk 47, Staff 62, cross-role 48 = **289 clean scans**. Includes six added opened-draft and three added More-tasks scans.                                                                                                                                                                                                                                          |
| Responsive/layout                      | Six widths 320/360/390/768/1024/1440; **285 layout/font inspections**, no page-wide overflow, visible button overlap/clipping or inconsistent checked font; target, keyboard, drawer, native confirmation/cancel, query/history, source fields and reduced-motion assertions retained.                                                                                                                                  |
| Enlarged text                          | Existing 200% root-text and narrow CSS reflow scenarios pass. Some inherited pixel-sized metadata remains fixed; this is not native browser zoom, formal screen-reader or physical-device acceptance. Those remain unverified.                                                                                                                                                                                          |
| Source/artifact privacy                | 959 maintained source files and tracked diff scanned using verified Gitleaks 8.30.1: zero findings. 718 deployable server/static files and 38 trace manifests: zero known private/synthetic fixture matches or private runtime/test entries. Standalone output is not configured; no standalone-runtime pass claimed. All 655 original website hashes/Git state and the separate integration checkout remain unchanged. |
| Authenticated DB/integration/E2E       | **Not executed / blocked**, not passed. No safe isolated database/runtime exists. No persistence, rollback/rejection, actual MFA/role/direct-route denial, report generation or real receipt/payslip acceptance claim.                                                                                                                                                                                                  |

The immutable socket-denial preload remains active for unit/static/build. Browser component APIs are explicitly intercepted against ephemeral owned servers; synthetic mutation rejection never reaches a backend. Protected service ports are excluded. No private maintenance receipt is read/copied. New tests preserve the existing database/origin refusals instead of weakening them.

Initial private measurement-wrapper errors (page argument, omitted phase argument) and recovery of an expired temporary runner were corrected without changing application assertions. First successful evidence is retained under `after-first-reviewed`; final spacing edits were followed by fresh unit/static/format/policy/build/all-seven-suite checks. All final claimed results refer to the corrected source.

## Exact source changes and preservation

Six paths in this continuation:

1. `apps/erp/src/app/layout.tsx` — import the operational layer only.
2. `apps/erp/src/app/operational-polish.css` — new shared typography, wrapping/spacing and dialog/control constraints.
3. `apps/erp/src/components/dashboard-workspace.tsx` — source-only presentation ordering and secondary disclosure; handlers unchanged.
4. `apps/erp/tests/unit/operational-polish.test.tsx` — nine UI/negative-boundary regressions.
5. `apps/erp/tests/presentation/operational-review.mjs` — reusable database-free seven-suite layout/font/disclosure/open-form review.
6. `docs/erp/LOCAL_DEMO_READINESS_AND_OPERATIONAL_POLISH.md` — this truthful handoff.

Before work, 61 candidate paths and all 955 maintained source hashes matched the accepted baseline. Four new maintained paths increase the cumulative candidate to **65**; **953 of 955** pre-existing source paths are unchanged. Layout's only functional-source difference is the CSS import; all original Dashboard event handlers, fields, read/mutation hooks, query semantics and confirmations are preserved. Intentional task order/disclosure and typography changes are documented above. All backend/API/config/infra/seed/auth/financial/academic code, dependencies, original harnesses, assets and workflow/routing policy remain unchanged.

No stage, commit, push, merge, rebase, PR #2 operation or deployment. Git index remains empty; HEAD/branch unchanged. Exact cumulative inventory and SHA-256 values are private evidence, not a staging proposal:

```text
apps/erp/src/app/attendance/page.tsx
apps/erp/src/app/clerk-presentation.css
apps/erp/src/app/communications/page.tsx
apps/erp/src/app/dashboard/page.tsx
apps/erp/src/app/fees/page.tsx
apps/erp/src/app/globals.css
apps/erp/src/app/layout.tsx
apps/erp/src/app/operational-polish.css
apps/erp/src/app/payroll/page.tsx
apps/erp/src/app/registry/page.tsx
apps/erp/src/app/staff-presentation.css
apps/erp/src/app/student-presentation.css
apps/erp/src/app/teacher-presentation.css
apps/erp/src/app/timetable/page.tsx
apps/erp/src/components/assessment-workspace.tsx
apps/erp/src/components/attendance-workspace.tsx
apps/erp/src/components/clerk-records.tsx
apps/erp/src/components/communication-workspace.tsx
apps/erp/src/components/dashboard-workspace.tsx
apps/erp/src/components/domain-forms.tsx
apps/erp/src/components/fee-workspace.tsx
apps/erp/src/components/learning-workspace.tsx
apps/erp/src/components/navigation-groups.ts
apps/erp/src/components/payroll-workspace.tsx
apps/erp/src/components/registry-workspace.tsx
apps/erp/src/components/scheduling-workspace.tsx
apps/erp/src/components/staff-presentation.tsx
apps/erp/src/components/student-overview.tsx
apps/erp/src/components/student-results.tsx
apps/erp/src/components/teacher-overview.tsx
apps/erp/src/components/teaching-presentation.tsx
apps/erp/src/components/workspace-icon.tsx
apps/erp/src/components/workspace-navigation.tsx
apps/erp/src/components/workspace-shell.tsx
apps/erp/tests/presentation/clerk-fixtures.ts
apps/erp/tests/presentation/clerk-review.mjs
apps/erp/tests/presentation/final-review.mjs
apps/erp/tests/presentation/fixtures.ts
apps/erp/tests/presentation/operational-review.mjs
apps/erp/tests/presentation/portal-review.mjs
apps/erp/tests/presentation/simple-fixtures.ts
apps/erp/tests/presentation/simple-review.mjs
apps/erp/tests/presentation/staff-fixtures.ts
apps/erp/tests/presentation/staff-review.mjs
apps/erp/tests/presentation/student-fixtures.ts
apps/erp/tests/presentation/student-review.mjs
apps/erp/tests/presentation/teacher-fixtures.ts
apps/erp/tests/presentation/teacher-review.mjs
apps/erp/tests/unit/clerk-presentation.test.tsx
apps/erp/tests/unit/final-presentation.test.tsx
apps/erp/tests/unit/operational-polish.test.tsx
apps/erp/tests/unit/simple-usability.test.tsx
apps/erp/tests/unit/staff-presentation.test.tsx
apps/erp/tests/unit/student-presentation.test.tsx
apps/erp/tests/unit/teacher-presentation.test.tsx
apps/erp/tests/unit/workspace-presentation.test.tsx
docs/erp/LOCAL_DEMO_READINESS_AND_OPERATIONAL_POLISH.md
docs/erp/PORTAL_PREMIUM_PHASE1_VALIDATION.md
docs/erp/PORTAL_PREMIUM_PHASE2_TEACHER_VALIDATION.md
docs/erp/PORTAL_PREMIUM_PHASE3_STUDENT_VALIDATION.md
docs/erp/PORTAL_PREMIUM_PHASE4_CLERK_VALIDATION.md
docs/erp/PORTAL_PREMIUM_PHASE5_STAFF_VALIDATION.md
docs/erp/PORTAL_PREMIUM_PHASE6_DEMO_WALKTHROUGH.md
docs/erp/PORTAL_PREMIUM_PHASE6_FINAL_UIUX_REVIEW.md
docs/erp/PORTAL_SIMPLE_FIRST_USABILITY_VALIDATION.md
```

Original website and integration checkout preservation is independently verified in final evidence. Protected records/assets/59 frozen bindings/private receipts were not accessed or modified; no fresh database count/hash claim is made. The existing 4705 process retains its original in-memory synthetic bundle and is not the new UI or a functional ERP. Its original source-hash startup guard will refuse to rebuild from changed source until a separately authorized preview refresh/revalidation; no guard was bypassed or preview script changed. Do not represent restarting that old launcher as a way to launch the new authenticated demo.

Rollback, only if explicitly requested: recover the two modified existing files from this continuation's SHA-verified `source-before/` copies and review removal of only the four new scope paths. Keep all prior accepted source/evidence. No rollback, deletion, Git reset/clean or database reset occurred.

## Prioritized next actions and owner handoff

1. **P0 blocker:** supply an authorized isolated guest/runtime and approve its exact browser origin/access plan. Then implement/verify fail-closed ownership/target guards and run genuine migrations/seed/authenticated tests there. Do not use Mac 27028 or change its guard by environment alone.
2. **P1 acceptance:** persist and reconcile five-role synthetic workflows, independent financial/academic review and negative ownership/grant cases. Provide real credentials only in restricted ignored local files; verify actual listener, HTTP/TLS and signed-in pages before giving a functional URL or start/stop commands.
3. **P2 remaining UX:** college first-use testing, true browser zoom, assistive technology, real mobile/other engines and unrepresented operational forms. Review the new shared typography and More tasks disclosure with operators. Address demonstrated issues without dropping complete records.

There is deliberately no assumed functional restart/stop/reset command or fake login instruction. Missing infrastructure blocks that deliverable, not the completed safe source work. Review the screenshots and actual six-file implementation; database-backed startup, safe persistent demo operations and production readiness remain incomplete.
