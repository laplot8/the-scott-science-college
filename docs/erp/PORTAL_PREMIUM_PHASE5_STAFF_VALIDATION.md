# ERP Premium Phase 5 — Simple Staff experience

29 October 2026. Local presentation-only continuation on `feature/erp-portal-premium-uiux`; HEAD remains `75900ea185aab525dd23b568df43042b4b560ca7`. All 45 accepted Phase 1–4/Simple-first candidate hashes were verified before work, together with 945 maintained source hashes. Prior source and accepted screenshots were preserved. No authenticated or institutional acceptance is claimed.

## Actual supported Staff workflow and source audit

Staff self-service uses existing routes, not separate new modules:

| Need                  | Existing route and actual source                                          | Boundary preserved                                                                                                                                                                                                                                          |
| --------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Own profile           | `/registry`, existing record-kind/name/code/status filters and pagination | Server filters basic DTOs by the authenticated user's binding. Staff self-service has no editing authority. The own DTO supplies name, kind, institutional code, record ID and active state; no job title, qualification or verification claim is invented. |
| Attendance and leave  | `/attendance`, `attendance/view`                                          | Own employee rows, actual review/status fields, own leave requests, existing request/cancellation and encrypted synthetic evidence. Existing action/ownership/approval checks remain server-enforced.                                                       |
| Salary and payslips   | `/payroll`, original payroll view and payslip route                       | Own immutable approved payroll-line snapshots. Components, signed adjustments, period/source IDs and Paid/Unpaid come from existing data. No draft payroll, publication state, salary calculation or new balance is invented.                               |
| Notices and support   | `/communications`, existing communication view                            | Authorized notices, permitted support cases, source dates/author labels, participant reply/file actions and existing pagination. Notice author/reviewer IDs are deliberately withheld by the DTO; no sender name is guessed.                                |
| Other available tasks | Existing server-selected dashboard journeys/account and unchanged sidebar | Current grants and MFA still determine routes. No role-name grant, duplicate destination or unsupported shortcut is added.                                                                                                                                  |

The profile initially defaulted to the **Student** record-kind filter for all users. A linked Staff user therefore saw no Staff profile until choosing Staff manually. The frontend now defaults only the qualified read-only Staff presentation to the existing `kind=Staff` read filter. Explicit URL selections still win; other roles still default to Student. This is a documented supported UI default change, not a new query key, API contract, authorization bypass or data write.

Attendance has exactly **Present, Absent, Leave, NotRecorded**. It has no Late state; none was introduced. Employee verification states (PendingVerification, Verified, Rejected) are separate from attendance status. A pending leave request is not approved leave. Own records remain scoped by the original server logic, with additional owner-ID withholding in the new own employee/payslip renderers.

Payroll's Staff response already contains approved lines with base, allowances, deductions, verified extra teaching, signed approved adjustments and source total. Original own UI showed mainly a total and download link. The response distinguishes **Paid/Unpaid**; it does not expose a separate Published flag or draft/calculated runs to ordinary Staff. The new interface therefore does not invent those states or infer payment from approval/readiness.

## Genuine issues and selected direction

- **P0:** no new backend/security or financial-calculation defect established. All security/business implementations remain unchanged; authenticated acceptance remains pending.
- **P1:** the profile default filter hid the linked Staff record; employee attendance appeared after unrelated student attendance and the leave form; a salary total lacked a readable component breakdown; technical IDs dominated visible payslip link wording. These are presentation/discovery issues in existing functionality.
- **P2:** personal records and statuses were dense, Staff views did not use the existing premium typography, date metadata was not fully surfaced in communications, and desktop employee/payslip records wasted width. Existing grant-filtered navigation, validation, disabled states and real workflows were preserved, not described as broken.

The selected design keeps plain words, source identity, compact neutral cards, visible labels and meaningful task links. It uses navy/royal blue/sky/ivory and the existing licensed Source Sans 3 / Source Serif 4. No library, asset, logo, photo, localization or partial Urdu switcher was added. Actual college media and the original public website remain unchanged.

## Implemented changes

### Staff dashboard

The existing Staff-selected dashboard gets the Staff typography and plain task labels: My profile, View attendance and leave, View salary and payslips, View messages and notices. Its server-granted journeys are ordered for daily self-service, with unknown authorized destinations retained and Account unchanged. No route, metric, notice count, salary total or data request is invented. Source cards, exception identifiers, filters, caveats and pagination remain. The existing Staff overview heading and all other role expectations remain; the sidebar catalogue and drawer source are untouched.

### Profile

The actual server page uses “My profile”; its section uses “Profile details,” avoiding a duplicate heading. Read-only profile cards display the complete basic own DTO, including full identifiers and Active/Archived. Existing search/type/status filters and pages remain. No self-edit control, hidden employment claim or additional person-read request is added. The office/Clerk/Teacher/Student presentation remains outside this variant.

### Attendance and leave

Qualified Staff self-service shows own employee history before leave forms. Actual status and review are separate labeled fields; date, kind, version, profile ID and attendance ID remain readable. Another employee's owner-ID row is withheld by the Staff renderer. Own correction records remain available. Desktop uses compact two-column records at sufficient width; mobile stacks without truncating data.

The empty unrelated Student attendance section is omitted only for this Staff variant **when it has no rows**. Actual student rows, if returned for a mixed own-person composition, remain. Elevated/office/teaching grants retain the original composition and all management forms. No calculation or grant is changed.

Leave remains on the same page with real in-page Attendance history / Leave requests anchors and keyboard-focusable arrival headings. The original request/cancellation fields, encrypted evidence notice, inclusive/exclusive date semantics, reason requirement, ownership and payloads remain. Staff action visibility additionally requires the actual `leave.request` grant; an unavailable-permission message replaces unsupported actions. Multiple own profile choices can show their source IDs. No leave is automatically approved, counted or cancelled.

### Salary and payslips

Only the own, non-office Staff presentation displays readable approved salary cards. Each keeps the supplied employee/period, source payment status, original total and exact components. No arithmetic or floating conversion is introduced; original `pkr`/`toMinor` code and all financial handlers are unchanged. Signed negative adjustments and zero remain exact.

“Approved net salary” describes the approved period snapshot, not a current unpaid balance. Approval does not mean Paid. Source readiness remains under source references, not promoted to approval/payment. The existing download moves before secondary component details; its visible wording is plain “Download approved payslip,” with the **original exact accessible name and URL** retained, including the source ID. Every salary component stays visible. Period/contract/run/payslip/attendance/source references remain in a labeled native disclosure. No other employee line is rendered by the Staff helper; broad-office DTOs and stale loading/error amounts are withheld from the own presentation. Other roles retain the original payroll composition and forms.

### Messages and notices

Staff notices and support records use the scoped typography/spacing and actual publication/opened/updated/thread timestamps in Asia/Karachi. Supplied author labels such as You/Assigned handler remain; redacted sender identities are not reconstructed. Existing content, dates, references, state/routing notices, pagination, reply visibility and private attachment props/handlers remain. Staff create/reply form visibility additionally requires the corresponding actual existing ticket grant; no authoring, triage, polling, background delivery or new endpoint is introduced.

## Exact Phase 5 source inventory

Ten existing paths changed relative to the accepted 45-path candidate:

1. `apps/erp/src/app/layout.tsx`
2. `apps/erp/src/app/registry/page.tsx`
3. `apps/erp/src/app/attendance/page.tsx`
4. `apps/erp/src/app/payroll/page.tsx`
5. `apps/erp/src/app/communications/page.tsx`
6. `apps/erp/src/components/dashboard-workspace.tsx`
7. `apps/erp/src/components/registry-workspace.tsx`
8. `apps/erp/src/components/attendance-workspace.tsx`
9. `apps/erp/src/components/payroll-workspace.tsx`
10. `apps/erp/src/components/communication-workspace.tsx`

Six new paths:

1. `apps/erp/src/app/staff-presentation.css`
2. `apps/erp/src/components/staff-presentation.tsx`
3. `apps/erp/tests/presentation/staff-fixtures.ts`
4. `apps/erp/tests/presentation/staff-review.mjs`
5. `apps/erp/tests/unit/staff-presentation.test.tsx`
6. `docs/erp/PORTAL_PREMIUM_PHASE5_STAFF_VALIDATION.md`

Phase 5 is **16 paths**. Cumulative Phase 1–5/Simple-first candidate is **57 unstaged/untracked paths**. Four existing dirty source paths are extended; six previously clean application files become dirty and six paths are new. No old report/test assertion or source work was overwritten.

### Cumulative retained inventory — review only, no staging authority

```text
apps/erp/src/app/attendance/page.tsx
apps/erp/src/app/clerk-presentation.css
apps/erp/src/app/communications/page.tsx
apps/erp/src/app/dashboard/page.tsx
apps/erp/src/app/fees/page.tsx
apps/erp/src/app/globals.css
apps/erp/src/app/layout.tsx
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
apps/erp/tests/presentation/fixtures.ts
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
apps/erp/tests/unit/simple-usability.test.tsx
apps/erp/tests/unit/staff-presentation.test.tsx
apps/erp/tests/unit/student-presentation.test.tsx
apps/erp/tests/unit/teacher-presentation.test.tsx
apps/erp/tests/unit/workspace-presentation.test.tsx
docs/erp/PORTAL_PREMIUM_PHASE1_VALIDATION.md
docs/erp/PORTAL_PREMIUM_PHASE2_TEACHER_VALIDATION.md
docs/erp/PORTAL_PREMIUM_PHASE3_STUDENT_VALIDATION.md
docs/erp/PORTAL_PREMIUM_PHASE4_CLERK_VALIDATION.md
docs/erp/PORTAL_PREMIUM_PHASE5_STAFF_VALIDATION.md
docs/erp/PORTAL_SIMPLE_FIRST_USABILITY_VALIDATION.md
```

Exact SHA-256 classification is retained privately in the candidate inventory. All 935 pre-existing source paths outside the ten Phase 5 existing paths are checked unchanged; previous Teacher/Student/Clerk styles/helpers/tests and source security boundaries remain intact.

## Genuine synthetic visual evidence

Evidence directory: ignored/private `.local/portal-staff-phase5/`. Installed sandboxed Chrome, DPR 1, 960px viewport height and actual components/styles/hooks are used. Explicit synthetic/no-authentication banners distinguish these from real Staff sessions. Only deterministic test navigation and intercepted DTOs are substituted; external/unexpected requests fail, and the owned ephemeral server rejects APIs. No retained database, credential, private receipt or real personal/financial record is used.

Original source bytes and server title wording are replayed for baseline captures with hash verification. No source rollback or active-service replacement is used. The early title adapter was corrected to mirror the actual old/new server page titles; superseded captures are retained separately, not used as acceptance evidence.

Six review views × six widths give **36 matching before/after pairs**: Dashboard, explicit Staff-filter profile, Attendance, Leave, Salary, Messages. Leave and Attendance are states/sections of the same supported route, not separate invented modules. Focused leave, source-reference, reply-focus and intercepted-error evidence is also retained.

The primary profile comparison uses the **same explicit `kind=Staff` filter** in both phases. Separate default-route screenshots prove the real discovery correction: before `/registry` returned zero Staff profiles under its Student default; after the existing Staff default returns the one synthetic linked profile. No record was inserted to produce that change.

| View       | 390px before → after                                                                                                                      | 1440px before → after                                                                                                                       |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| dashboard  | [before](../../.local/portal-staff-phase5/before/dashboard-390.png) → [after](../../.local/portal-staff-phase5/after/dashboard-390.png)   | [before](../../.local/portal-staff-phase5/before/dashboard-1440.png) → [after](../../.local/portal-staff-phase5/after/dashboard-1440.png)   |
| profile    | [before](../../.local/portal-staff-phase5/before/profile-390.png) → [after](../../.local/portal-staff-phase5/after/profile-390.png)       | [before](../../.local/portal-staff-phase5/before/profile-1440.png) → [after](../../.local/portal-staff-phase5/after/profile-1440.png)       |
| attendance | [before](../../.local/portal-staff-phase5/before/attendance-390.png) → [after](../../.local/portal-staff-phase5/after/attendance-390.png) | [before](../../.local/portal-staff-phase5/before/attendance-1440.png) → [after](../../.local/portal-staff-phase5/after/attendance-1440.png) |
| leave      | [before](../../.local/portal-staff-phase5/before/leave-390.png) → [after](../../.local/portal-staff-phase5/after/leave-390.png)           | [before](../../.local/portal-staff-phase5/before/leave-1440.png) → [after](../../.local/portal-staff-phase5/after/leave-1440.png)           |
| salary     | [before](../../.local/portal-staff-phase5/before/salary-390.png) → [after](../../.local/portal-staff-phase5/after/salary-390.png)         | [before](../../.local/portal-staff-phase5/before/salary-1440.png) → [after](../../.local/portal-staff-phase5/after/salary-1440.png)         |
| messages   | [before](../../.local/portal-staff-phase5/before/messages-390.png) → [after](../../.local/portal-staff-phase5/after/messages-390.png)     | [before](../../.local/portal-staff-phase5/before/messages-1440.png) → [after](../../.local/portal-staff-phase5/after/messages-1440.png)     |

Additional evidence: [default profile before](../../.local/portal-staff-phase5/before/profile-default-390.png), [default profile after](../../.local/portal-staff-phase5/after/profile-default-390.png), [leave heading focus](../../.local/portal-staff-phase5/after/leave-heading-focus-390.png), [leave rejection](../../.local/portal-staff-phase5/after/leave-rejected-390.png), [salary source references](../../.local/portal-staff-phase5/after/salary-source-references-320.png), [message reply focus](../../.local/portal-staff-phase5/after/messages-reply-focus-390.png).

### First meaningful task and record positions

Actual CSS-pixel Y positions include the same synthetic banner and 960px viewport. Root scrollWidth equals the viewport in every final six-width case. Typography adds useful readability; task Y is not claimed to improve universally. All dashboard daily tasks remain reachable in the initial viewport. Profile and own attendance records become easier to locate.

| Width | Before first dashboard task Y | After Y | Before own attendance record Y | After Y | Final scrollWidth |
| ----- | ----------------------------- | ------- | ------------------------------ | ------- | ----------------- |
| 320   | 612.91                        | 633.94  | 2275.69                        | 869.00  | 320               |
| 360   | 638.91                        | 655.94  | 2141.58                        | 809.62  | 360               |
| 390   | 638.91                        | 655.94  | 2095.39                        | 809.62  | 390               |
| 768   | 540.42                        | 557.45  | 1663.45                        | 680.25  | 768               |
| 1024  | 490.31                        | 507.34  | 1613.34                        | 630.14  | 1024              |
| 1440  | 496.83                        | 513.86  | 1596.77                        | 590.47  | 1440              |

At 390px, the first own employee record moves from Y=2095.39 to Y=809.62; at 1440px, 1596.77 to 590.47. The explicit Staff profile record moves from Y=888.02 to 846.06 on mobile, and 632.33 to 578.38 on desktop. The default profile additionally changes from zero to one correctly filtered synthetic record.

### Page-height tradeoffs

| View       | Width | Before height | After height |
| ---------- | ----- | ------------- | ------------ |
| dashboard  | 390   | 2314          | 2347         |
| dashboard  | 1440  | 1673          | 1684         |
| profile    | 390   | 1135          | 1429         |
| profile    | 1440  | 960           | 1036         |
| attendance | 390   | 2786          | 4007         |
| attendance | 1440  | 2176          | 2151         |
| salary     | 390   | 1038          | 2367         |
| salary     | 1440  | 960           | 1216         |
| messages   | 390   | 3441          | 3508         |
| messages   | 1440  | 2611          | 2669         |

Salary becomes taller because full actual components replace a bare total/link. Attendance cards improve readability but increase mobile height; moving history earlier shifts the leave heading down (390px: 797.98 → 2657.25). A real in-page Leave requests link provides direct keyboard/touch arrival without hiding either history or the form. Desktop two-column grids reduce the unused width. No universal height/performance improvement is claimed.

## Fresh validation

All applicable safe local gates passed against the final Staff application candidate. Runtime and dependencies remain Node 24.22.1, pinned pnpm 11.25.0, Next.js / eslint-config-next 16.4.3 and React / React DOM 19.3.0. Installed pinned tools were executed directly; no install, lockfile regeneration or service activation occurred.

| Gate                                   | Actual result                                                                                                                                                                                                                                                                        |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Full ERP unit suite                    | 151 tests in 22 files passed, including 18 new Staff tests.                                                                                                                                                                                                                          |
| Type generation, TypeScript and ESLint | `next typegen`, `tsc --noEmit`, `eslint . --max-warnings 0`: exit 0; zero warnings.                                                                                                                                                                                                  |
| Full repository formatting             | Pinned Prettier `--check .`: exit 0; report formatted separately before the final check.                                                                                                                                                                                             |
| Source/media/CI policy                 | `check-public-assets.mjs`, `audit-repository.mjs`, `validate-ci.mjs`: all exit 0. These are local policy checks, not a claim that remote CI executed.                                                                                                                                |
| Native production build                | Unchanged Next.js 16.4.3 Turbopack build: exit 0, 5 static pages generated; dynamic ERP routes retained. Protected socket denial remained enabled.                                                                                                                                   |
| Staff browser presentation             | 36 six-width view cases and 62 clean axe scans, including long labels, loading, empty/error/denied states, default profile, keyboard anchors, salary source references, mobile drawer and reduced motion.                                                                            |
| Retained Phase 1 browser regression    | 20 clean axe scans, six-width shell/dashboard review.                                                                                                                                                                                                                                |
| Retained Teacher Phase 2               | 24 responsive cases / 24 clean axe scans.                                                                                                                                                                                                                                            |
| Retained Simple-first                  | 30 role-width cases / 40 clean axe scans.                                                                                                                                                                                                                                            |
| Retained Student Phase 3               | 30 responsive cases / 42 clean axe scans.                                                                                                                                                                                                                                            |
| Retained Clerk Phase 4                 | 30 responsive cases / 47 clean axe scans.                                                                                                                                                                                                                                            |
| Combined browser accessibility         | 235 axe scans, zero violations. All six suites passed with no page errors, unexpected requests or page-wide overflow. Chrome component review, not authenticated end-to-end acceptance.                                                                                              |
| Source/privacy                         | All 951 maintained source files exported without private runtime/evidence; retained verified Gitleaks 8.30.1 source and tracked-diff scans returned zero findings. Staff content scan found no operator paths or credentials.                                                        |
| Deployable artifact/privacy            | 718 server/static files and 38 trace manifests scanned: zero known private/synthetic fixture matches or private runtime/test trace entries. Standalone output is not configured; no standalone execution is claimed.                                                                 |
| Preservation                           | 935 pre-existing source hashes outside the 10 extended files unchanged; all 655 original website hashes and its exact Git state preserved; integration checkout unchanged. Cumulative candidate has 57 paths, of which this phase affects 16. Empty Git index; no commits or pushes. |

Evidence remains ignored under `.local/portal-staff-phase5/`: `checks/`, six `*-regression-final.log` files, before/after `results.json`, `functionality-equivalence.json`, `candidate-inventory.json`, `preservation.json`, `content-scan.json`, redacted source/diff scans and `artifact-privacy.json`. Screenshots are genuine component renders with explicit synthetic context. Production artifacts contain no presentation fixtures.

The network-denial preload prevented database/protected-service connections during unit/static/build checks. Component browser APIs were intercepted synthetic responses on owned ephemeral test servers. One leave POST was deliberately intercepted and rejected inside Playwright to verify the unchanged payload and error handling; it never reached a backend or database. No live leave, salary, account or message mutation occurred.

During implementation, the synthetic communications fixture was corrected to satisfy the existing required DTO, the actual profile's duplicate heading was corrected to “Profile details”, and the before/after harness titles were aligned with their actual source pages. Superseded captures were retained privately. Existing security/financial assertions and prior regression harnesses were not weakened or changed. Visual inspection confirmed readable salary components, correct signed adjustment text, clear focus and wrapping. Mobile height increases are disclosed above rather than treated as universal improvements.

## Functionality, finance and privacy preservation

Pre-Staff source comparison verifies all original event handlers: Dashboard 6, Registry 20, Attendance 17, Payroll 7, Communications 16 (**66 total**). Original action/form/review/private-file helpers, query/action/effect call sites, native field props/constraints/confirmations and all four moduleSession calls remain equivalent. No financial calculator, status-count rule, leave/attendance policy, private attachment prop, source payload or idempotency/CSRF mechanism was changed.

Documented Staff-only presentation differences are the supported initial Staff kind selection, narrow existing leave/ticket controls by actual grants, owner-only own-record rendering, stale own-salary withholding, and omission of an unrelated **empty** student section. These do not expand authority; all server ownership, classification, enrollment, MFA and business guards remain decisive. Server data/contracts and all backend modules stay unchanged.

The original website checkout/Git state, protected services, 111 retained records, 34 college assets, 59 frozen bindings and private receipt remain untouched. No fresh database recount/hash claim is made: no database, real account or protected service was connected or operated. No runtime, dependency or lockfile change, fixture writer, staging, commit, push, rebase, merge, PR update or deployment occurred.

## Remaining authenticated acceptance

Synthetic component acceptance does not certify live login/MFA, true server role/owner denials, leave updates, payroll reconciliation/payment, payslip body generation or private-file delivery. Before readiness/publication, use an approved isolated CI/guest against this exact candidate and the unchanged original authenticated replica-set/identity boundaries. Never target the retained Mac website database.

Run the existing complete ERP integration/browser suites and website regressions against the actual candidate SHA. Verify five-role/mixed/revoked grants, own profile/employee/salary enforcement, approved/Paid/Unpaid history, pending/rejected/cancelled leave, exclusive end dates, stale-version denial, exact signed payroll sources, download authorization, designated support routing/reply visibility and file gates. No prior baseline CI run proves current-candidate authenticated acceptance. Browser selectors that predate the earlier Simple-first wording need separate exact review there; do not weaken tests or routing/authentication to obtain green output.

Firefox/WebKit, real touch devices/iOS, formal assistive-technology testing, institutional usability acceptance and real-network performance remain unverified. Staff basic profile data is deliberately limited by the own DTO; showing job title or other withheld employment fields would require a separately reviewed backend/API change. No such change is included. The unresolved stacked-PR routing guard remains unchanged and publication is outside this phase.

## Recommended cross-role Phase 6 — not implemented

After owner review, perform a bounded final cross-role consistency/usability pass: representative Principal/Teacher/Student/Clerk/Staff tasks, long-label/empty/error/permission states, keyboard and real-device review, terminology consistency and shared CSS duplication assessment. Prioritize an approved isolated exact-candidate authenticated acceptance run before any readiness claim. Review financial/leave confirmations and source-date/approval language with authorized college operators. Preserve all guards, existing data, exact money and prior slices. Any shared-component cleanup, backend requirement or publication/routing change needs its own exact reviewed scope; no Phase 6 implementation or Git publication follows automatically.
