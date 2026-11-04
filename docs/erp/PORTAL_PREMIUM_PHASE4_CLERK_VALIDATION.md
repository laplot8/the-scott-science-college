# ERP Premium Phase 4 — Simple Clerk experience

29 October 2026. Local presentation-only work on `feature/erp-portal-premium-uiux`, unchanged base `75900ea185aab525dd23b568df43042b4b560ca7`. The accepted 35-path Phase 1–3/Simple-first candidate was hash-verified before changes. No institutional or authenticated financial acceptance is claimed.

## Actual Clerk workflow audit

Existing supported workflows were inspected before implementation. The dashboard already exposes server-filtered journeys, metrics and review queues; Clerk registry access normally leads to `/registry`, while fee-account reading leads to `/fees`. Navigation remains driven by actual grants and MFA context. Merely displaying a Clerk role does not grant finance or registry access. Synthetic review uses an explicitly declared `finance.prepare` composition, not a claim that every Clerk automatically has it.

Registry supports name/institutional-code search, record-kind and active/archive filters, 20-row pages, full authorized record editing with reason/version controls, protected revision history, enrollment/transfers, teaching allocations, grant-controlled roster/guardian functions and CSV preview. The name/code search does **not** search the internal UUID; guidance preserves that distinction. There is no standalone Student-detail page or View button: the existing **Edit** action selects the record and opens its form. Read-only and roster compositions retain their original actions and server scope.

Fees supports office student name/code/UUID search, student-account and due-date filters, paged student/plan/proposal catalogues, exact-source account totals, charge cohorts, lifetime allocated ledger events, retained receipt links and authorized synthetic plan/charge/payment/adjustment forms. Independent approval, self-review denials, confirmation dialogs, finance permissions and financial integrity remain server-enforced. It has no new Admissions, Payments, Expenses or Refund page. Receipt download is the existing server text receipt route, not an invented PDF/print workflow.

### Genuine issues selected

- **P0:** no new security or money-calculation defect established by this presentation audit. Those boundaries remain unchanged and authenticated acceptance remains pending.
- **P1:** fee links were less prominent than other dashboard tasks; mobile registry results required a wide action table; identical names lacked a visible full record ID; selecting Edit gave no focus/scroll arrival; fee preparation/proposal content preceded ledgers; receipts were buried after ledger event lists.
- **P2:** source financial lines were hard to scan, technical identifiers/amounts ran together, and Clerk forms lacked short task guidance and the established typography. Existing search, native validation, zero/empty/error states, safe confirmation focus and disabled controls were already functional, not fabricated defects.

## Changes made

### Dashboard and navigation

The server-selected Clerk view with an actual office-registry grant receives “My office dashboard” and “Daily office tasks.” Only its existing journey list is reordered: registry, fees, then other available office work. “Find students and registry records” retains `/registry`; fees retains `/fees`. No journey is added or removed, and no statistics or new dashboard request is introduced. All source cards, filters, queue identifiers, date caveats and pagination remain. The original expandable sidebar, grant/MFA checks, role labels, route destinations, active indication and mobile drawer are untouched.

### Registry and selected records

The real search form gains a clear scoped panel and short guidance. Existing fields, query keys, debounce, history, kind/status filters and pagination are retained. Name, institutional code, full source record ID, Active/Archived state and original Edit/History controls stay visible. A semantic captioned table remains on desktop; its same native rows become readable mobile cards with explicit table/row/header/cell roles and visible labels. There is one DOM copy, with no hidden duplicate records or page-wide overflow.

Selecting the original Edit control shows a source-backed selected-record summary with name, code, record ID, state, optional version/account binding/source. Unknown data and verification claims are not invented. The full original form, other kind-specific fields and reason-required Save/Cancel remain. A Clerk-only effect focuses and instantly scrolls the existing edit heading into view; original edit/save handlers are unchanged. The existing history action and all other registry forms remain. No record mutation is sent by the review harness.

### Fees, financial meaning and forms

Only the Clerk presentation with an actual office DTO gets the reordered financial layout: individual ledgers/receipts first, then clearly labeled displayed-account-page totals, then the original plan/preparation and independent-proposal content. Non-Clerk order remains unchanged. The ledger renderer is defined once; its original financial forms are rendered once, not duplicated. No new read endpoint or cross-module authorization shortcut is introduced.

Each ledger exposes the actual name and full student UUID, existing outstanding/overdue amounts, original receipt numbers/routes/payment IDs and source reversed flag. Receipt links move before charges/events, with real in-page Receipts/Charges/Ledger events anchors for long records. Every source charge/event identifier, amount, reversal reference and original order within its section is retained. Charge date, billing period and approved plan ID are additionally displayed from the existing DTO. Full charge and event information stays visible; no audit context is collapsed just to shorten the screen.

All money still uses the original BigInt-based `pkr` and `toMinor` functions. No client balance/overdue/paid calculation or floating conversion is introduced. Collected/refunded totals retain their cohort/lifetime-allocation basis; displayed account-page totals are not labeled school-wide totals. Financial event **kinds** use neutral text rather than the shared pending-state badge. A recorded payment, Pending proposal, Refunded/reversed receipt, VoidCharge and nonzero outstanding remain distinct. Zero/empty accounts are not called Paid; revised/void receipt states not supplied by the contract are not invented.

Identical student names in existing Clerk selectors are disambiguated using source UUIDs without altering option values. A payment disclosure repeats the actual student's name/ID and explains the existing `charge ID | PKR amount` format and two-decimal constraint. Every field name, required constraint, handler, payload, date rule, conversion, idempotency/CSRF path, confirmation and approval predicate is preserved. No automatic post, pay, refund, void, approve or reverse action was added. Stale Clerk financial content is withheld during refresh/loading/error. The original safe no-JavaScript fallback remains.

### Shared identity

One Clerk-specific stylesheet reuses the existing Scott navy, royal blue, sky blue, ivory, local Source Sans 3 / Source Serif 4, buttons and form conventions. No dependency, font, logo or photography was added. Existing Teacher/Student/Principal styles and global navigation source remain unchanged. Informational financial records have no fake clickable-card interaction.

## Exact implementation inventory

Seven existing paths changed relative to the accepted candidate:

1. `apps/erp/src/app/layout.tsx`
2. `apps/erp/src/app/registry/page.tsx`
3. `apps/erp/src/app/fees/page.tsx`
4. `apps/erp/src/components/dashboard-workspace.tsx`
5. `apps/erp/src/components/registry-workspace.tsx`
6. `apps/erp/src/components/fee-workspace.tsx`
7. `apps/erp/tests/presentation/simple-review.mjs`

Six new paths:

1. `apps/erp/src/app/clerk-presentation.css`
2. `apps/erp/src/components/clerk-records.tsx`
3. `apps/erp/tests/presentation/clerk-fixtures.ts`
4. `apps/erp/tests/presentation/clerk-review.mjs`
5. `apps/erp/tests/unit/clerk-presentation.test.tsx`
6. `docs/erp/PORTAL_PREMIUM_PHASE4_CLERK_VALIDATION.md`

Phase 4 comprises **13 paths**; cumulative candidate comprises **45 unstaged/untracked paths**. The single existing Simple-first harness change updates only the after-phase Clerk heading expectation from “Clerk overview” to “My office dashboard”; before replay and all other roles/assertions retain their original expectations. It does not weaken any grant, keyboard, navigation or geometry assertion. Four previously clean application files become dirty, six paths are new, and the prior 35-path work remains retained.

## Genuine synthetic evidence

Evidence lives in ignored/private `.local/portal-clerk-phase4/`. Installed sandboxed Chrome, DPR 1, 960px viewport height, actual components/styles/read hooks and synthetic intercepted DTOs are used. No authenticated ERP account, backend or database is connected. The ephemeral backing server rejects API requests; interception fulfills only declared synthetic endpoints and rejects unexpected requests. A synthetic confirmed payment is intercepted and rejected before any server receives it, solely to check the exact original paisa payload, CSRF/idempotency and error feedback. No financial record is issued.

Original source bytes are replayed in-memory for before captures, with SHA-256 checks against the 939-path pre-Clerk snapshot. No working source is rolled back for screenshots. All previous accepted Phase 1–3/Simple-first captures were separately retained. The first fixture omitted the linked account's matching account-choice DTO; that synthetic inconsistency was corrected and both before/after recaptured from the same corrected data. Superseded captures are retained separately and are not acceptance evidence.

Five review views × six widths produce **30 matching before/after pairs**: Dashboard, registry/search, selected record, fees and receipt-focused evidence. Fees/receipts are views of the same existing page, not invented separate routes. Additional empty/loading/error/long/permission-denied, selected-heading focus, receipt-focus and financial confirmation screenshots are retained.

| View      | 390px before → after                                                                                                                    | 1440px before → after                                                                                                                     |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| dashboard | [before](../../.local/portal-clerk-phase4/before/dashboard-390.png) → [after](../../.local/portal-clerk-phase4/after/dashboard-390.png) | [before](../../.local/portal-clerk-phase4/before/dashboard-1440.png) → [after](../../.local/portal-clerk-phase4/after/dashboard-1440.png) |
| registry  | [before](../../.local/portal-clerk-phase4/before/registry-390.png) → [after](../../.local/portal-clerk-phase4/after/registry-390.png)   | [before](../../.local/portal-clerk-phase4/before/registry-1440.png) → [after](../../.local/portal-clerk-phase4/after/registry-1440.png)   |
| record    | [before](../../.local/portal-clerk-phase4/before/record-390.png) → [after](../../.local/portal-clerk-phase4/after/record-390.png)       | [before](../../.local/portal-clerk-phase4/before/record-1440.png) → [after](../../.local/portal-clerk-phase4/after/record-1440.png)       |
| fees      | [before](../../.local/portal-clerk-phase4/before/fees-390.png) → [after](../../.local/portal-clerk-phase4/after/fees-390.png)           | [before](../../.local/portal-clerk-phase4/before/fees-1440.png) → [after](../../.local/portal-clerk-phase4/after/fees-1440.png)           |
| receipts  | [before](../../.local/portal-clerk-phase4/before/receipts-390.png) → [after](../../.local/portal-clerk-phase4/after/receipts-390.png)   | [before](../../.local/portal-clerk-phase4/before/receipts-1440.png) → [after](../../.local/portal-clerk-phase4/after/receipts-1440.png)   |

Focused evidence: [selected record arrival](../../.local/portal-clerk-phase4/after/record-selected-focus-390.png), [mobile receipts](../../.local/portal-clerk-phase4/after/receipts-focus-390.png), [mobile confirmation](../../.local/portal-clerk-phase4/after/payment-confirmation-390.png), [desktop confirmation](../../.local/portal-clerk-phase4/after/payment-confirmation-1440.png).

### Six-width measurements

Coordinates are CSS pixels from the viewport top under identical synthetic conditions, including the same review banner. Table values are actual measured positions, not predicted live authenticated geometry. Every final view's root scrollWidth equals its viewport width. Larger typography and short instructions can move the first search slightly down; the fee task, ledger and receipts are prioritized rather than claiming universal height reduction.

Dashboard fee action:

| Width | Before Y | After Y | After scrollWidth |
| ----- | -------- | ------- | ----------------- |
| 320   | 744.91   | 669.94  | 320               |
| 360   | 770.91   | 695.94  | 360               |
| 390   | 770.91   | 695.94  | 390               |
| 768   | 584.42   | 553.45  | 768               |
| 1024  | 534.31   | 503.34  | 1024              |
| 1440  | 540.83   | 509.86  | 1440              |

First ledger:

| Width | Before Y | After Y | After scrollWidth |
| ----- | -------- | ------- | ----------------- |
| 320   | 2348.88  | 1509.53 | 320               |
| 360   | 2290.55  | 1499.94 | 360               |
| 390   | 2225.81  | 1422.41 | 390               |
| 768   | 1643.61  | 972.59  | 768               |
| 1024  | 1593.50  | 922.48  | 1024              |
| 1440  | 1576.92  | 905.91  | 1440              |

First original receipt download:

| Width | Before Y | After Y | After scrollWidth |
| ----- | -------- | ------- | ----------------- |
| 320   | 3051.11  | 1975.97 | 320               |
| 360   | 2928.59  | 1893.28 | 360               |
| 390   | 2845.86  | 1792.66 | 390               |
| 768   | 2001.47  | 1277.56 | 768               |
| 1024  | 1951.36  | 1227.45 | 1024              |
| 1440  | 1852.59  | 1187.78 | 1440              |

First registry search field:

| Width | Before Y | After Y | After scrollWidth |
| ----- | -------- | ------- | ----------------- |
| 320   | 605.42   | 708.72  | 320               |
| 360   | 623.42   | 703.47  | 360               |
| 390   | 623.42   | 703.47  | 390               |
| 768   | 487.33   | 539.12  | 768               |
| 1024  | 437.22   | 489.02  | 1024              |
| 1440  | 443.73   | 495.53  | 1440              |

At 390px, fees moves from Y=770.91 to 695.94; the first ledger from 2225.81 to 1422.41 and receipt from 2845.86 to 1792.66. At 1440px, ledger moves from 1576.92 to 905.91 and receipt from 1852.59 to 1187.78. First registry/dashboard tasks remain within the 960px first screen. The full fee page is intentionally longer when all retained charges, source IDs and events are rendered readably; search/account selection and real section anchors reduce task scrolling without erasing financial context.

## Fresh checks

All safe applicable final local gates passed using approved Node.js 24.22.1 and pinned pnpm 11.25.0. Installed CLIs were invoked directly; no install or dependency update was used. Next.js/eslint-config-next 16.4.3 and React/React DOM 19.3.0 remain unchanged.

| Gate                             | Actual final result                                                                                                                                                                                                                                                  |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Complete ERP unit/security suite | **133 tests in 21 files passed**, including 16 new Clerk tests and all prior 117 cases.                                                                                                                                                                              |
| Strict static checks             | `next typegen`, `tsc --noEmit`, and `eslint . --max-warnings 0` passed.                                                                                                                                                                                              |
| Formatting                       | Full repository `prettier --check .` passed; no unrelated files were auto-formatted.                                                                                                                                                                                 |
| Source/media/CI policy           | Existing `check-public-assets.mjs`, `audit-repository.mjs`, `validate-ci.mjs` passed.                                                                                                                                                                                |
| Native production build          | Next.js 16.4.3 default Turbopack build passed, including TypeScript and static generation. No bundler/runtime/dependency change.                                                                                                                                     |
| Clerk browser presentation       | **30 six-width cases, 47 axe scans**, zero violations, unexpected requests, page errors or horizontal overflow.                                                                                                                                                      |
| Retained Phase 1 browser         | All existing cases passed; **20 axe scans**, zero violations/page errors.                                                                                                                                                                                            |
| Retained Teacher Phase 2         | **24 screen/width cases, 24 axe scans**, all passed with zero unexpected requests/page errors.                                                                                                                                                                       |
| Retained Simple-first            | **30 five-role/width cases, 40 axe scans**, all passed after the one exact Clerk-heading expectation update.                                                                                                                                                         |
| Retained Student Phase 3         | **30 screen/width cases, 42 axe scans**, all passed with zero unexpected requests/page errors.                                                                                                                                                                       |
| Total accessibility scans        | **173 axe scans**, zero reported violations. This is automated component acceptance, not formal screen-reader acceptance.                                                                                                                                            |
| Source/privacy                   | **945 source paths** exported/scanned; verified-release Gitleaks 8.30.1 source and tracked-diff scans report zero findings. Phase 4 content has zero operator-path/credential findings. No private maintenance receipt or operational evidence was read or exported. |
| Artifact privacy                 | **710 server/static files and 38 trace manifests** checked: no known private/synthetic fixture payloads, fake build credentials or private runtime/test entries. Standalone output is not configured; no standalone-runtime claim.                                   |
| Preservation                     | **932 of 939 pre-existing Portal paths unchanged** outside the seven Phase 4 existing paths. All **655 original website source hashes**, its exact Git state, integration checkout and six report-asset-related paths unchanged.                                     |
| Git safety                       | Same branch and HEAD; 45 unstaged/untracked paths; zero staged files. `git diff --check` passed. No commit, push, merge, PR or deployment operation.                                                                                                                 |

Native commands: ERP `node_modules/vitest/vitest.mjs run tests/unit`; `node_modules/next/dist/bin/next typegen`; `node_modules/typescript/bin/tsc --noEmit`; `node_modules/eslint/bin/eslint.js . --max-warnings 0`; `node_modules/next/dist/bin/next build`. Root formatting and policy commands use the existing installed Prettier and three repository scripts above. The retained immutable socket-denial guard is preloaded for unit/static/build checks. Parser-valid synthetic build environment values do not provision or connect a database. No production server is started.

Browser coverage includes 44×44px visible controls (checkboxes use their associated label target), footer clearance, full financial values/identities, semantic mobile/desktop records, long names/receipt IDs, granted navigation, mobile active route/Escape focus return, direct keyboard task navigation, actual query key/value propagation, specific-student lookup, selected heading focus/record fields, read-only ID, Cancel, revision-history reading, empty search, both pagination directions, fee name/UUID/account filters, real section anchors, original receipt URLs and return to Dashboard. It also exercises native confirmation initial focus, boundary Tab/Shift+Tab, Escape/Keep editing cancellation, zero intercepted sends on cancellation, exact original `400.01 → 40001` payment/allocation payload with version-independent source identifiers/CSRF/idempotency, one intercepted rejection and original error feedback. Reduced motion remains active. No financial payload reaches a backend.

Initial failures/corrections are retained honestly: a new harness variable and a new unit import produced zero-warning lint failures; a new SSR required-field test incorrectly depended on HTML attribute order; the retained Simple-first harness still expected the old Clerk heading; and a synthetic linked-account choice was missing. Only the relevant new tests/fixture or Clerk heading expectation were corrected. Visual review removed duplicated newly added totals, corrected the new grid's missing display declaration, prioritized real receipt links and shortened repeated guidance. No old security assertion, finance behavior, threshold or permission was weakened. Fresh final mandatory gates above passed after the applicable changes. Final evidence, exact hashes, scan outputs and command logs are ignored/private in `.local/portal-clerk-phase4/`.

## Source, financial and preservation evidence

Pre-Clerk source comparison verifies all original event handlers (Dashboard 6, Registry 20, Fees 10), original money/mutation/query helpers, query/action hooks, every original form/control prop and confirmation string. Both server moduleSession calls are exact. Only one Registry effect is added: presentation focus/scroll. Financial handlers are compared as a multiset because existing ledger forms move in the Clerk document order; their AST contents and payloads remain exact.

No server/API/schema/finance helper, database guard, identity/session/MFA/role grant, source/media manifest, package/lockfile, workflow or PR-routing file is changed. The original website's source/Git state, integration checkout, private receipts, protected ports and retained data are untouched. The 111 records, 34 approved college assets and 59 frozen bindings are protected by no database/private-runtime operations; no fresh DB recount or hash claim is made. No installation, fixture writer, service operation, staging, commit, push, PR change, merge or deployment occurred.

## Pending authenticated acceptance and limitations

Frontend synthetic acceptance does not certify login/MFA, actual server denials, real enrollment ownership, financial transactions, reconciliation, true receipt download content or concurrency. Before any publication or readiness claim, run exact-candidate tests in an approved isolated CI/guest using the unchanged original authenticated ERP replica-set/database guards. Never connect fixture tests to the retained Mac website database. Verify five-role and mixed-grant denials, expired/revoked privileges, similar-name selection, query/history/paging, stale-version saves, exact partial allocations, idempotent retries, self-approval denial, refunds/voids, independent approvals and audit/receipt history against synthetic guest data. All existing ERP integration/browser suites, website regressions and artifact/security gates must then pass against the candidate SHA. Prior baseline CI is not current-candidate authenticated acceptance.

The existing PR-routing policy remains unresolved and unchanged; no new PR publication is authorized here. Chrome component checks are not Firefox/WebKit, formal screen-reader, true mobile/iOS or institutional user acceptance. Financial preparation still uses the existing explicit UUID/allocation text format, with new guidance; a future allocation editor would require a separately reviewed exact-conversion/payload and financial-regression plan. Large returned account pages can remain long: no server pagination contract or essential financial context was changed.

## Recommended Staff Phase 5 — not implemented

Audit the Staff user's existing own profile, attendance/leave, salary/payslip and message routes. Prioritize plain task labels, own-record/source-date context, readable published payslip status and clear leave/communication feedback using existing grants. Preserve payroll arithmetic, period approvals, private identity and all source/financial controls. Begin only after owner review of Clerk Phase 4; no Phase 5 implementation is included.
