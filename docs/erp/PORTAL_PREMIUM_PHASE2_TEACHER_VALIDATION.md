# ERP Portal Premium UI/UX Phase 2 — Teacher Experience

## Outcome and acceptance boundary

Implemented locally on `feature/erp-portal-premium-uiux`, based on `75900ea185aab525dd23b568df43042b4b560ca7`. The accepted ten-file Phase 1 foundation remains in place. This phase changes presentation and adds grant-gated reads through existing authorized endpoints; it adds no ERP capability, endpoint, schema or authorization rule.

Database-free component acceptance is complete. Authenticated sign-in, MFA, real session expiry, assignment enforcement, database-backed mutation acceptance and five-role integration acceptance remain **pending** an approved isolated ERP environment against this exact candidate. The protected website database is never a test prerequisite. Synthetic browser captures are not an authenticated ERP session or institutional content.

## Actual source and design audit

Existing strengths: canonical source-driven dashboard values; server-selected authorized role views; real grant-filtered module navigation; scoped schedule and learning endpoints; history, search, date/type filters and pagination; native confirmations, unsaved-edit protection and private attachment controls. These are retained rather than rebuilt.

No new P0 security defect was established. P1: the dashboard lacked the class/subject context already available through authorized schedule reads; schedule day cards stretched empty days alongside populated days; diary/homework record metadata made class, subject, state and deadlines harder to scan. P2: Teacher views could better match the website typography, and the desktop learning form/list competed in a long single column. Existing working empty/error/loading states are refined, not described as broken.

The actual website tokens and locally licensed fonts were inspected. Teacher views use navy `#15364A`, royal blue `#176B9D`, sky blue `#5B9BD3`, ivory `#FAF8F3`, restrained borders and white surfaces. The shared Phase 1 shell remains unchanged. Existing Source Sans 3 and Source Serif 4 WOFF2 bytes are referenced from the website font directory, with its existing SIL Open Font License files preserved. No new font, photograph, brand asset, library or dependency was added. Their combined source size is 79,756 bytes; font faces are used only by the Teacher scope, with local delivery and swap behavior. This is not a measured performance improvement claim.

## Dashboard and source boundaries

The current server-validated Teacher view, `learning.write` and the corresponding `schedule.read` / `learning.read` grants enable the added panels. Merely displaying a Teacher role name grants nothing. Principal or other selected role views retain their original composition. Every existing server guard still decides access.

The new context panels read existing `scheduling/week?start=<current-local-date>` and `learning/view` responses through the unchanged abortable `useDomainView` / `domainApi` pipeline. Each source has its own loading, error and retry state. Stale source facts are withheld while loading. No response contract was expanded.

The schedule preview shows up to four returned lessons with date, time, class/section, subject, teacher and room, then links to the existing full timetable. An explicit cap note appears when more than four are returned. It does not claim to be a complete teacher-assignment catalogue: the existing response omits the user binding required to establish that independently. Labels say “returned” and “authorized” rather than inventing ownership. No new private roster was imported.

The existing learning widgets supply published-entry counts and recorded deadlines, including genuine zero/empty states. No attendance statistics, workload estimate or artificial pending-task count was invented. Current daily-source panels are explicitly separate from the existing overview date filters. Source KPI cards, exceptions, search, pagination and the original journey destinations—including attendance and assessments—remain unchanged.

## Timetable presentation

A date rail and compact lesson cards replace equal-height empty day columns for the grant-selected Teacher presentation. All seven existing dates, lesson ordering, timezone, exclusive range endpoint, section/teacher controls, previous/next navigation, list mode and print action remain. Empty days retain an honest small label. Unknown room data remains “No room specified.”

List mode uses a captioned table with scoped headers inside a named, keyboard-focusable scrolling region; its 540px minimum width is contained within the panel. Normal mobile week mode stacks readable lessons without page-wide horizontal scrolling. Mobile filter fields use full-width rows, and native inputs retain 16px text to avoid focus zoom on iOS. The actual iOS browser has not been tested. Non-Teacher/admin schedule presentation and allocation forms are retained.

## Diary and homework presentation

The same original `/learning` component renders both workflows. Source counts/deadlines, create form and records use clearer panels. At 1200px and above, create and record panels sit side by side; narrower widths preserve the original create-before-record order. All fields, filters, date shortcuts, records, edit/transition/history actions, attachment controls and pagination remain available.

Teacher records show a shared StatusBadge for the actual state plus explicit class/section and subject definitions. Original publication/deadline conversion, text content, states and revision labels are preserved. Neutral cards do not acquire fake click behavior. No new publication permission, approval step or submission behavior is introduced.

The original ownership predicates, seven-day policy display/enforcement, unsaved-edit guard, safe native fallback form action, CSRF and idempotency handling remain. Student/read-only presentation uses the original fragments and summary rather than inheriting the Teacher panel layout. Server-side cutoffs, audience eligibility, quarantine/scanning and authorization are unchanged.

## Exact Phase 2 file inventory

Fourteen paths are involved in this phase; three overlap Phase 1, so the complete uncommitted Phase 1 + 2 candidate contains 21 paths, not 24.

| Path                                                   | Purpose                                                                               |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `apps/erp/src/app/layout.tsx`                          | Import scoped Teacher stylesheet.                                                     |
| `apps/erp/src/app/dashboard/page.tsx`                  | Pass existing session action grants; retain pageSession.                              |
| `apps/erp/src/app/timetable/page.tsx`                  | Select Teacher presentation with existing learning.write grant; retain moduleSession. |
| `apps/erp/src/app/teacher-presentation.css`            | Scoped fonts, panels, schedule, record and responsive styles.                         |
| `apps/erp/src/components/dashboard-workspace.tsx`      | Grant-gated, server-selected Teacher context; preserve overview behavior.             |
| `apps/erp/src/components/teacher-overview.tsx`         | Independent existing-source read panels and honest states.                            |
| `apps/erp/src/components/teaching-presentation.tsx`    | Shared source-faithful lesson, week/list and widget presentation.                     |
| `apps/erp/src/components/scheduling-workspace.tsx`     | Optional Teacher renderer; preserve every existing handler.                           |
| `apps/erp/src/components/learning-workspace.tsx`       | Teacher panels, metadata and badges; preserve every existing handler.                 |
| `apps/erp/tests/presentation/portal-review.mjs`        | Existing Phase 1 harness: local WOFF2 loader/content type only.                       |
| `apps/erp/tests/presentation/teacher-fixtures.ts`      | Typed, explicitly synthetic fixtures; never a seed or production authorization.       |
| `apps/erp/tests/presentation/teacher-review.mjs`       | Isolated real-component browser harness with intercepted synthetic responses.         |
| `apps/erp/tests/unit/teacher-presentation.test.tsx`    | Twelve new focused regressions.                                                       |
| `docs/erp/PORTAL_PREMIUM_PHASE2_TEACHER_VALIDATION.md` | This validation report.                                                               |

No application source outside these Teacher-related paths was changed by Phase 2. Phase 1 global CSS, sidebar/navigation, icons, shell, existing unit tests, fixtures and report retain their accepted bytes. Neither the PR-routing guard nor any workflow, dependency manifest, lockfile, website source, ERP backend/API, financial service, schema, database configuration, session or MFA implementation was modified.

## Genuine before/after evidence

Chrome, browser sandbox enabled, DPR 1, 960px viewport height, identical clearly labeled synthetic component account/source conditions. Components and their real read hooks are bundled in an isolated test seam; only Next navigation/link/image adapters and network responses are substituted. No production test route exists. Every screenshot retains the synthetic/no-authentication banner. Screenshots/results stay in ignored `.local/portal-teacher-phase2`; they are not a publication inventory.

| Screen    | Width  | Baseline                                                               | Candidate                                                            |
| --------- | ------ | ---------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Dashboard | 390px  | [Before](../../.local/portal-teacher-phase2/before/dashboard-390.png)  | [After](../../.local/portal-teacher-phase2/after/dashboard-390.png)  |
| Dashboard | 1440px | [Before](../../.local/portal-teacher-phase2/before/dashboard-1440.png) | [After](../../.local/portal-teacher-phase2/after/dashboard-1440.png) |
| Timetable | 390px  | [Before](../../.local/portal-teacher-phase2/before/timetable-390.png)  | [After](../../.local/portal-teacher-phase2/after/timetable-390.png)  |
| Timetable | 1440px | [Before](../../.local/portal-teacher-phase2/before/timetable-1440.png) | [After](../../.local/portal-teacher-phase2/after/timetable-1440.png) |
| Diary     | 390px  | [Before](../../.local/portal-teacher-phase2/before/diary-390.png)      | [After](../../.local/portal-teacher-phase2/after/diary-390.png)      |
| Diary     | 1440px | [Before](../../.local/portal-teacher-phase2/before/diary-1440.png)     | [After](../../.local/portal-teacher-phase2/after/diary-1440.png)     |
| Homework  | 390px  | [Before](../../.local/portal-teacher-phase2/before/homework-390.png)   | [After](../../.local/portal-teacher-phase2/after/homework-390.png)   |
| Homework  | 1440px | [Before](../../.local/portal-teacher-phase2/before/homework-1440.png)  | [After](../../.local/portal-teacher-phase2/after/homework-1440.png)  |

All four mobile and desktop compositions were visually inspected, plus narrow layouts and timetable list/focus states. Additional [timetable focus](../../.local/portal-teacher-phase2/after/timetable-focus-390.png) and [homework input focus](../../.local/portal-teacher-phase2/after/homework-focus-390.png) captures show existing focus indicators. The harness also retains empty, loading, failed-source and long-label 320px captures for Dashboard, Timetable and Homework.

### Six-width measurements

Full document heights in CSS pixels: before → after. At every row the document scroll width equals its viewport width; no page-wide horizontal overflow was detected.

| Width | Dashboard height | Timetable height | Diary height | Homework height |
| ----- | ---------------- | ---------------- | ------------ | --------------- |
| 320   | 2889 → 4262      | 2600 → 2545      | 4202 → 4645  | 4438 → 4875     |
| 360   | 2668 → 3863      | 2550 → 2370      | 4009 → 4305  | 4234 → 4539     |
| 390   | 2600 → 3673      | 2472 → 2247      | 3834 → 4157  | 4059 → 4391     |
| 768   | 1876 → 2882      | 1789 → 1688      | 2895 → 3203  | 3097 → 3413     |
| 1024  | 2020 → 2690      | 1739 → 1658      | 2845 → 3153  | 3047 → 3363     |
| 1440  | 1759 → 2378      | 1414 → 1538      | 2655 → 2371  | 2857 → 2581     |

These are not universal height-reduction claims. The dashboard adds two useful source panels; stacked mobile learning metadata and better grouping increase page length. At 1440px, the two-column learning workspace reduces total scrolling. The timetable prioritizes readable lesson context over minimum desktop height. All fields/actions remain; none are hidden to shorten a page. Creation remains above records on mobile, so frequent record-only users still scroll past the existing form; a later owner-reviewed navigation refinement could address that.

Every visible Teacher button/input/select/summary and new source link in the 24 primary captures passed the 44×44px target assertion. Informational cards remain noninteractive. Long class/subject/title fixtures reflow at 320px. Native select menus retain platform behavior; unusually long selected values may still be abbreviated by the browser within the control, while full lesson/record facts wrap below.

## Fresh validation

Approved Node 24.22.1, pinned pnpm 11.25.0 and retained installed/frozen tools; no package installation, version change or lockfile write. Framework remains Next.js 16.4.3, React/React DOM 19.3.0.

| Gate                                                     | Actual result                                                                                                                                                                                                |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Complete ERP unit suite                                  | 86/86 passed across 18 files: original 74 plus 12 Teacher tests.                                                                                                                                             |
| Type generation and TypeScript                           | Passed.                                                                                                                                                                                                      |
| ESLint                                                   | Passed, zero warnings.                                                                                                                                                                                       |
| Full repository Prettier                                 | Passed; final report formatting checked separately.                                                                                                                                                          |
| `check-public-assets`, `audit-repository`, `validate-ci` | Passed; no asset changes or policy waivers.                                                                                                                                                                  |
| Native ERP production build                              | Passed on the final source/CSS candidate; Next.js 16.4.3, native Turbopack, exit 0.                                                                                                                          |
| Teacher responsive browser review                        | 24/24 screen/width compositions passed.                                                                                                                                                                      |
| Teacher axe WCAG 2 A/AA, 2.1 AA, 2.2 AA tags             | 24 scans, zero violations. This is automated coverage, not complete WCAG certification.                                                                                                                      |
| Teacher states/interactions                              | 12 narrow empty/error/loading/long states; list/next-week query, keyboard scrolling, mobile drawer Escape/focus return, search/empty/reset, draft expansion, input focus and reduced-motion checks passed.   |
| Synthetic create contract                                | One intercepted POST rejected with synthetic HTTP 400; original lesson/type/body, Pakistan-to-UTC publication/deadline fields, CSRF and idempotency verified. No request reached an ERP backend or database. |
| Phase 1 component regressions                            | Passed all six Principal widths, five role compositions, drawer/focus/query/history/confirmation checks and 20 axe scans.                                                                                    |
| Functionality equivalence                                | AST comparison: all 19 learning and 22 timetable event handlers, helper functions and PrivateAttachments props match the pre-Phase-2 source.                                                                 |
| Source/artifact privacy and preservation                 | 927 maintained source files and complete tracked diff scanned: zero secret findings. 771 build files and 38 trace manifests: zero private/test-secret findings.                                              |

The six Principal full-page captures are byte-identical to accepted Phase 1. The broader comparison has 28 identical images out of 31; three auxiliary modal captures differ in PNG bytes. They were visually inspected, with the corresponding behavior/focus tests passing; no claim of pixel identity is made for those three. No Phase 1 design source was changed.

During development, strict typing caught missing `date`/`id` fields in the new synthetic DTO fixtures; these were corrected to the existing contract. Two new SSR expectations initially treated a badge as contiguous raw markup and lowercased React's dateTime attribute; the tests now assert the actual rendered semantics and badge. An unused harness import was removed for zero-warning lint. The extended harness initially dismissed the preserved dirty-form beforeunload prompt after its rejected save; it now explicitly acknowledges discarding only synthetic input before the final focus test. One capture timed out during concurrent build activity; the unchanged check then completed in a standalone browser run. No security rule, original assertion or application behavior was weakened to resolve these test setup issues.

Unit/build execution uses an immutable socket-denial guard. Its preflight proves all eight protected connect call forms are rejected before network access. Synthetic test-only configuration satisfies the unchanged strict parser without connecting to the URI. Browser responses are intercepted before network delivery; its backing server rejects API requests, refuses external origins and binds/closes only its owned ephemeral loopback port. No fixture writer, database client, real submission, service restart, Mailpit or protected-port operation was run.

## Preservation and remaining acceptance

The original website checkout, all 111 retained database records, 34 approved college assets, 59 frozen bindings and private authorization are outside this task. No database connection or mutation occurred. The 111-record count was not freshly queried, and no new live privacy verification is claimed. Retained source/asset invariants are checked independently; do not confuse no-access preservation with a new database audit.

Preservation verification confirms all 913 pre-existing maintained files outside the exact Phase 2 scope are byte-identical, including Phase 1 styling/navigation and all website/server/security/dependency/media files. All 655 original-website source hashes, its Git HEAD/status and the clean integration checkout remain unchanged. The three original ERP report assets still match their approved manifest hashes. Font hashes and the 21-path candidate inventory are retained in ignored review evidence. No files are staged and the local branch HEAD is unchanged.

All existing retained Next/security/dependency checks remain; this UI task makes no claim to have rerun the separate online vulnerability audit or authenticated GitHub CI. Existing CI evidence belongs to the integration baseline, not this uncommitted candidate. The original `feature/erp-*` PR-routing policy remains unchanged and still requires a separately approved stacked-PR resolution. No stage, commit, push, PR #2 change, merge or deployment occurred.

Before authenticated acceptance, use only an owner-approved isolated environment: exact candidate commit/source, original fail-closed DB identity/replica/auth configuration, fresh synthetic principals and existing origins. Run login/MFA/session expiry, five-role direct-route/grant denials, teacher assignment isolation, seven-day cutoff (including boundary/rejection), private attachment quarantine/download ownership, actual diary/homework transitions/history, real pagination, timetable navigation and reconciliation. Confirm no cross-teacher/student data leaks and that forged role/query values still fail. Never substitute the original website MongoDB or signed localhost preview.

## Recommended Student Phase 3

First complete isolated authenticated acceptance of Phases 1–2. Then refine the existing Student daily-work path: timetable → published diary/homework → submission status and deadlines. Reuse these read-only lesson/status patterns with actual enrollment/audience grants, preserve student-own submission/file boundaries, and avoid Teacher create/transition controls. Student workflows, academic/financial calculations and new ERP capabilities require a separate scope; none are implemented here.
