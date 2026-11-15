# Simple-first ERP Portal Usability Validation

Final local review: 29 October 2026.

## Outcome and scope

Implemented locally on `feature/erp-portal-premium-uiux`, with HEAD unchanged at `75900ea185aab525dd23b568df43042b4b560ca7`. The accepted 21-path Phase 1–2 candidate was hash-verified and preserved before editing. This pass contains 13 presentation/test/documentation paths; the cumulative unstaged candidate now contains 27 paths.

The new owner direction prioritizes simple shared navigation and task discovery. Student-specific timetable, results and submission redesign is not included in this pass; those remain existing functionality for the recommended next slice. No backend capability, financial calculation, grant, session rule, database write or publication operation is included.

Local component acceptance is complete. Authenticated five-role/runtime acceptance remains **pending** a separately approved isolated environment against this exact candidate. All screenshots are synthetic, clearly labeled and database-free; these are scripted component usability checks, not a real-user study or authenticated ERP session.

## Existing navigation audit

The retained Phase 16/Phase 1 navigation already had real grant-filtered routes, decorative icons with text, a correct current-page indicator, session expiry/logout, notifications, an accessible modal mobile drawer, independent scrolling and 44px targets. Those strengths were reused. There was no demonstrated dead link or missing current-page indicator to repair.

P1: all authorized pages appeared at once under four broad static headings. The representative Principal menu exposed 13 links, making frequently used academic, people, finance and reporting destinations compete. “Workspace,” “Academic registry,” “Private communications” and the generic dashboard “Open source workspace” were less direct than task-oriented language. On non-Teacher dashboards, the existing task links appeared after filters and summary cards. Teacher source links followed the lesson/details content and were also below the initial mobile viewport.

P2: required native fields had no consistent visible required marker. Existing labeled inputs, validation, busy states, unsaved-edit handling and sensitive-action confirmations were already functional. This pass decorates those existing requirements rather than inventing validation or removing confirmations.

No new P0 security defect was established. Permissions remain server-enforced; sidebar presentation does not confer authority.

## Exact old-to-new mapping

All original destination strings and grant/MFA predicates are retained. The original grant-bearing tuple catalogue remains in SessionNavigation; the new pure organizer receives only already-permitted links. No role name is used to grant navigation. Office registry permissions affect wording/order only.

| Existing route    | Old heading / label                             | New placement / label                                                                                                                        |
| ----------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `/dashboard`      | Workspace / Workspace                           | Direct Dashboard link.                                                                                                                       |
| `/assistant`      | Workspace / Private assistant                   | Messages & help / Private assistant; direct if it is the only available entry. Existing needsMfa restriction remains.                        |
| `/reports`        | Workspace / Reports & PTM                       | Direct Reports link; the existing report/PTM functionality remains inside the same route.                                                    |
| `/registry`       | Academic work / Academic registry               | People & attendance / Students, staff & classes for registry.manage or registry.roster; otherwise Profile & attendance / My profile & class. |
| `/timetable`      | Academic work / Class timetable                 | Academics / Timetable; direct when it is the only available academic page.                                                                   |
| `/attendance`     | Academic work / Attendance & leave              | People or Profile & attendance / Attendance & leave.                                                                                         |
| `/learning`       | Academic work / Diary & homework                | Academics / Diary & homework. One existing route covers both; no duplicate destination.                                                      |
| `/assessments`    | Academic work / Assessments & results           | Academics / Exams & results.                                                                                                                 |
| `/communications` | Office & communication / Private communications | Messages & help / Messages & notices; direct if no sibling is permitted.                                                                     |
| `/fees`           | Office & communication / Fees & receipts        | Fees & salary / Fees & receipts when payroll is also available; otherwise direct Fees & receipts.                                            |
| `/payroll`        | Office & communication / Salary & Khata         | Fees & salary / Salary & Khata when fees are also available; otherwise direct Salary & Khata.                                                |
| `/account`        | Account / Account & security                    | Account / Account & security when account management is also available; otherwise direct.                                                    |
| `/accounts`       | Account / Manage demo accounts                  | Account / Manage demo accounts.                                                                                                              |

These are existing ERP application pages. The mapping introduces no Admissions, Payments, Expenses, separate Diary/Homework, Students-only module or invented approval route. A future caller-supplied authorized destination is retained in an “Other available pages” fallback instead of silently disappearing. Empty groups are omitted. Each destination appears once in the sidebar.

### Representative role/grant matrix

These counts describe the retained **synthetic fixture grants**, not fixed permission policy inferred from a role. Custom/mixed grants still determine the actual menu.

| Fixture   | Authorized links retained | Initial visible choices | Common task discovery                                                                                                            |
| --------- | ------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Principal | 13                        | 7                       | People & attendance → Students, staff & classes; Fees & salary → Fees & receipts; Academics → Exams & results; Reports directly. |
| Teacher   | 10                        | 6                       | Academics → Timetable or Diary & homework; Profile & attendance → Attendance & leave.                                            |
| Student   | 10                        | 6                       | Academics → Diary & homework or Exams & results; own profile and fees retain their guards.                                       |
| Clerk     | 9                         | 6                       | People & attendance → Students, staff & classes; Fees & salary → Fees & receipts; Timetable directly.                            |
| Staff     | 7                         | 5                       | Profile & attendance → Attendance & leave; Salary & Khata directly.                                                              |

A direct destination takes one navigation decision; a grouped destination takes category plus link, two decisions. Mobile additionally requires opening the retained drawer. All critical granted functions remain reachable. Tests also exercise 120 deterministic mixed-grant/MFA compositions across the five displayed role names, confirming exactly the original permitted URL set with no duplicates or inferred role authority.

## Expandable sidebar behavior

Related multi-page sections use native details/summary disclosures, one level only. Single-destination sections remain direct links: forcing an extra expansion would make them slower to use. Dashboard and Reports are consequently easy to find without an extra category step.

Initially only the containing active group opens; a direct active destination needs no open group. On pathname changes the containing group is derived during rendering, rather than opened later by an effect. Current-page highlighting remains, including bounded nested routes; `/learning-old` does not count as `/learning`. Query changes preserve the current manual choice. Back/Forward keep the location understandable and restore the prior manual choice when retained in the component state.

Click/Enter/Space toggle the native summary; chevrons distinguish open/closed state and focus stays on the summary. Only one group is selected at a time. Hydrated aria-expanded mirrors native state and aria-controls points to the child panel; before hydration, native details semantics and permitted links remain available. No menu-role keyboard convention, hover-only access, multilevel submenu, browser storage or additional authority was introduced.

The original mobile modal, focus-boundary trap, Escape/close focus return, responsive breakpoint reset, independent drawer scrolling, notification visibility and sign-out/session-expiry handling remain. Selecting a link closes the drawer using its original handler. Sidebar links and disclosure targets retain at least 44×44px, with readable wrapping at narrow widths. The active group can be deliberately collapsed; its heading retains a current-section cue and the page breadcrumb remains visible.

## Dashboard and form refinements actually made

The actual dashboard page now uses the simple title “Dashboard”; identity and assigned roles remain in the sidebar/topbar. Each role overview has a short instruction and keeps its source date range and synthetic-policy disclosure.

For non-Teacher compositions, the existing server-granted task list moves before filters and summary cards; it is not duplicated. Full task lists use compact plain link rows rather than competing tiles, with every action still visible and at least 44px high. For the existing Teacher composition, the Phase 2 daily source panels retain their priority. Their two existing links now precede the lesson/widget details, so timetable and diary are easier to reach. All lessons, counts, deadlines, cap note, loading/error/retry states and read grants remain unchanged; no request was added. The full existing Teacher task list remains below its summary cards.

Task links use descriptive text such as “View timetable,” “View diary, homework and submissions,” “View exams and results” and “View fees and receipts,” keeping the original hrefs. The queue heading is “Items to review.” Source values, identifiers, counts, financial basis, warnings, pagination and selected-date caveats remain visible; they are not collapsed or erased to shorten the page.

Shared Field now displays “(required)” beside labels only when the **unchanged native control** is required. A child element's actual required prop is decisive; unused wrapper props do not invent new validation. The marker is outside the associated label and hidden from redundant screen-reader naming, so exact labels, native required semantics, field names/values, IDs and existing test lookups stay intact. Short label rows wrap naturally rather than overlapping fields.

Existing Save/Keep editing, confirmation, cancel/dismiss and navigation controls retain their behavior. No generic Back/Cancel button was added to a workflow without a defined safe outcome. Domain API, CSRF, idempotency, mutation payloads, success/error feedback and unsaved-edit protection are unchanged. No financial form, validation rule, seven-day cutoff or attachment permission was redesigned.

Scott navy/royal blue/ivory tokens, icons and Phase 1–2 typography are retained. No font, photograph, logo, dependency, translation or language switcher was added. Teacher timetable/diary/homework presentation and tests remain intact apart from the shared markers/menu and the two explicit overview-link placements.

## Before/after evidence

All captures use sandboxed installed Chrome, DPR 1 and 960px viewport height, with the actual components/styles and real abortable read hooks. Test-only Next navigation adapters and explicitly synthetic intercepted responses supply the review seam. External/API requests never reach an ERP backend. The backing server rejects API access and binds/closes only an owned ephemeral loopback port. No authenticated account or database is connected.

The original before UI was preserved before application edits against the hash-verified accepted candidate. Final comparisons replay those saved component/CSS bytes in memory with the same corrected grant-consistent fixtures as the after captures; loaded baseline source hashes are verified. No application files were restored or overwritten to replay the baseline. Do not use current source as an unchanged baseline. Original captures, source snapshots and detailed logs remain in ignored `.local/portal-simple-first`, outside any Git publication inventory.

| Role      | Width  | Before                                                               | After                                                              |
| --------- | ------ | -------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Principal | 390px  | [Before](../../.local/portal-simple-first/before/principal-390.png)  | [After](../../.local/portal-simple-first/after/principal-390.png)  |
| Principal | 1440px | [Before](../../.local/portal-simple-first/before/principal-1440.png) | [After](../../.local/portal-simple-first/after/principal-1440.png) |
| Teacher   | 390px  | [Before](../../.local/portal-simple-first/before/teacher-390.png)    | [After](../../.local/portal-simple-first/after/teacher-390.png)    |
| Teacher   | 1440px | [Before](../../.local/portal-simple-first/before/teacher-1440.png)   | [After](../../.local/portal-simple-first/after/teacher-1440.png)   |
| Student   | 390px  | [Before](../../.local/portal-simple-first/before/student-390.png)    | [After](../../.local/portal-simple-first/after/student-390.png)    |
| Student   | 1440px | [Before](../../.local/portal-simple-first/before/student-1440.png)   | [After](../../.local/portal-simple-first/after/student-1440.png)   |
| Clerk     | 390px  | [Before](../../.local/portal-simple-first/before/clerk-390.png)      | [After](../../.local/portal-simple-first/after/clerk-390.png)      |
| Clerk     | 1440px | [Before](../../.local/portal-simple-first/before/clerk-1440.png)     | [After](../../.local/portal-simple-first/after/clerk-1440.png)     |
| Staff     | 390px  | [Before](../../.local/portal-simple-first/before/staff-390.png)      | [After](../../.local/portal-simple-first/after/staff-390.png)      |
| Staff     | 1440px | [Before](../../.local/portal-simple-first/before/staff-1440.png)     | [After](../../.local/portal-simple-first/after/staff-1440.png)     |

Mobile group states at 390px:

| Role      | Previous full menu                                                                   | New closed groups                                                                      | Expanded example                                                                     |
| --------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Principal | [Before](../../.local/portal-simple-first/before/principal-drawer-collapsed-390.png) | [Collapsed](../../.local/portal-simple-first/after/principal-drawer-collapsed-390.png) | [Expanded](../../.local/portal-simple-first/after/principal-drawer-expanded-390.png) |
| Teacher   | [Before](../../.local/portal-simple-first/before/teacher-drawer-collapsed-390.png)   | [Collapsed](../../.local/portal-simple-first/after/teacher-drawer-collapsed-390.png)   | [Expanded](../../.local/portal-simple-first/after/teacher-drawer-expanded-390.png)   |
| Student   | [Before](../../.local/portal-simple-first/before/student-drawer-collapsed-390.png)   | [Collapsed](../../.local/portal-simple-first/after/student-drawer-collapsed-390.png)   | [Expanded](../../.local/portal-simple-first/after/student-drawer-expanded-390.png)   |
| Clerk     | [Before](../../.local/portal-simple-first/before/clerk-drawer-collapsed-390.png)     | [Collapsed](../../.local/portal-simple-first/after/clerk-drawer-collapsed-390.png)     | [Expanded](../../.local/portal-simple-first/after/clerk-drawer-expanded-390.png)     |
| Staff     | [Before](../../.local/portal-simple-first/before/staff-drawer-collapsed-390.png)     | [Collapsed](../../.local/portal-simple-first/after/staff-drawer-collapsed-390.png)     | [Expanded](../../.local/portal-simple-first/after/staff-drawer-expanded-390.png)     |

The five role desktop/mobile dashboards and navigation states were visually inspected, along with the final Teacher learning/timetable regressions. A [short 320px drawer](../../.local/portal-simple-first/after/drawer-scroll-320.png) verifies internal scrolling to account actions. Four 320px empty/error/loading/long-text states remain captured. Module-link navigation in this harness reaches a clearly labeled synthetic target; it verifies URL selection, active state and drawer behavior, **not** real module rendering or backend authorization.

### Six-width measurements

Y is the first **task link inside the main content**, excluding sidebar, breadcrumb and filter buttons. Heights are full document CSS pixels, including the same synthetic banner. No above-the-fold claim is made for every control. At all 30 role/width combinations, page scroll width equals viewport width.

| Role      | Width | First task-link Y: before → after | Page height: before → after |
| --------- | ----- | --------------------------------- | --------------------------- |
| Principal | 320   | 1010.91 → 612.91                  | 2846 → 2743                 |
| Principal | 360   | 882.91 → 638.91                   | 2648 → 2610                 |
| Principal | 390   | 882.91 → 638.91                   | 2580 → 2529                 |
| Principal | 768   | 755.62 → 540.42                   | 1934 → 1920                 |
| Principal | 1024  | 705.52 → 490.31                   | 1884 → 1870                 |
| Principal | 1440  | 638.03 → 496.83                   | 1798 → 1784                 |
| Teacher   | 320   | 1330.83 → 863.61                  | 4609 → 4502                 |
| Teacher   | 360   | 1241.59 → 861.31                  | 4252 → 4234                 |
| Teacher   | 390   | 1167.22 → 809.88                  | 4079 → 4036                 |
| Teacher   | 768   | 1002.30 → 693.95                  | 3151 → 3164                 |
| Teacher   | 1024  | 992.19 → 643.84                   | 2767 → 2767                 |
| Teacher   | 1440  | 958.70 → 650.36                   | 2436 → 2436                 |
| Student   | 320   | 1010.91 → 612.91                  | 3041 → 2938                 |
| Student   | 360   | 882.91 → 638.91                   | 2842 → 2804                 |
| Student   | 390   | 882.91 → 638.91                   | 2774 → 2723                 |
| Student   | 768   | 755.62 → 540.42                   | 1934 → 1920                 |
| Student   | 1024  | 705.52 → 490.31                   | 2078 → 2064                 |
| Student   | 1440  | 638.03 → 496.83                   | 1817 → 1803                 |
| Clerk     | 320   | 1010.91 → 612.91                  | 2527 → 2438                 |
| Clerk     | 360   | 882.91 → 638.91                   | 2328 → 2289                 |
| Clerk     | 390   | 882.91 → 638.91                   | 2260 → 2208                 |
| Clerk     | 768   | 755.62 → 540.42                   | 1849 → 1835                 |
| Clerk     | 1024  | 705.52 → 490.31                   | 1799 → 1785                 |
| Clerk     | 1440  | 638.03 → 496.83                   | 1731 → 1717                 |
| Staff     | 320   | 1010.91 → 612.91                  | 2605 → 2544                 |
| Staff     | 360   | 882.91 → 638.91                   | 2406 → 2395                 |
| Staff     | 390   | 882.91 → 638.91                   | 2338 → 2314                 |
| Staff     | 768   | 755.62 → 540.42                   | 1809 → 1809                 |
| Staff     | 1024  | 705.52 → 490.31                   | 1759 → 1759                 |
| Staff     | 1440  | 638.03 → 496.83                   | 1673 → 1673                 |

These are typed partial review DTOs, not complete authenticated dashboard responses. Journey lists use the actual server catalogue filtered by the fixture's current actions and selected role; cards and exceptions likewise avoid ungranted destinations. Measurements vary with that source shape. The table reports all actual first-link and height changes; the first-task positions improve without removing authorized data or links.

These are task-discovery improvements, not universal page-height reductions. Summary cards may start later because tasks now come first; the 320px Principal first-card position is recorded by the preserved Phase 1 harness. Required markers and help text can increase overall height, especially with narrow date labels. No control, warning, source record or financial information was hidden to reduce that height. Teacher's complete source-rich mobile dashboard still requires considerable scrolling; its early links and collapsed sidebar improve access without deleting details.

## Exact changed-file inventory

Thirteen paths in this Simple-first pass:

| Path                                                   | Purpose                                                                                              |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `apps/erp/src/app/dashboard/page.tsx`                  | Simple dashboard title; existing server session guard unchanged.                                     |
| `apps/erp/src/app/globals.css`                         | Targeted disclosure, task/marker and link-spacing presentation.                                      |
| `apps/erp/src/components/workspace-navigation.tsx`     | Native disclosures around the same granted links and retained drawer.                                |
| `apps/erp/src/components/navigation-groups.ts`         | Pure, one-level organization and descriptive labels.                                                 |
| `apps/erp/src/components/dashboard-workspace.tsx`      | Existing task placement, guidance and clearer review heading/action text.                            |
| `apps/erp/src/components/teacher-overview.tsx`         | Two existing source links before their details; other source rendering unchanged.                    |
| `apps/erp/src/components/domain-forms.tsx`             | Visible marker beside unchanged native labels/controls only.                                         |
| `apps/erp/tests/presentation/simple-fixtures.ts`       | Typed partial DTOs using the actual server journey catalogue and fixture grants.                     |
| `apps/erp/tests/presentation/simple-review.mjs`        | Five-role synthetic before/after and menu interaction harness.                                       |
| `apps/erp/tests/presentation/portal-review.mjs`        | Existing assertions adapted to intentional labels and Account expansion.                             |
| `apps/erp/tests/presentation/teacher-review.mjs`       | Dashboard title matches the actual revised page; existing assertions retained.                       |
| `apps/erp/tests/unit/simple-usability.test.tsx`        | Seventeen focused tests, including grant combinations, fixture consistency and validation negatives. |
| `docs/erp/PORTAL_SIMPLE_FIRST_USABILITY_VALIDATION.md` | This report.                                                                                         |

The preserved Phase 1/2 reports and unit tests were not rewritten. Existing browser assertions retain the same grant, geometry, focus, query/history, form and security intent. The old Account visibility check now opens its authorized parent first; URL-set checks inspect the actual retained anchors, and the new harness independently proves they can be reached by a user.

Cumulative Phase 1 + Teacher Phase 2 + Simple-first candidate: **27 paths**, all unstaged:

- `apps/erp/src/app/dashboard/page.tsx`
- `apps/erp/src/app/globals.css`
- `apps/erp/src/app/layout.tsx`
- `apps/erp/src/app/teacher-presentation.css`
- `apps/erp/src/app/timetable/page.tsx`
- `apps/erp/src/components/dashboard-workspace.tsx`
- `apps/erp/src/components/domain-forms.tsx`
- `apps/erp/src/components/learning-workspace.tsx`
- `apps/erp/src/components/navigation-groups.ts`
- `apps/erp/src/components/scheduling-workspace.tsx`
- `apps/erp/src/components/teacher-overview.tsx`
- `apps/erp/src/components/teaching-presentation.tsx`
- `apps/erp/src/components/workspace-icon.tsx`
- `apps/erp/src/components/workspace-navigation.tsx`
- `apps/erp/src/components/workspace-shell.tsx`
- `apps/erp/tests/presentation/fixtures.ts`
- `apps/erp/tests/presentation/portal-review.mjs`
- `apps/erp/tests/presentation/simple-fixtures.ts`
- `apps/erp/tests/presentation/simple-review.mjs`
- `apps/erp/tests/presentation/teacher-fixtures.ts`
- `apps/erp/tests/presentation/teacher-review.mjs`
- `apps/erp/tests/unit/simple-usability.test.tsx`
- `apps/erp/tests/unit/teacher-presentation.test.tsx`
- `apps/erp/tests/unit/workspace-presentation.test.tsx`
- `docs/erp/PORTAL_PREMIUM_PHASE1_VALIDATION.md`
- `docs/erp/PORTAL_PREMIUM_PHASE2_TEACHER_VALIDATION.md`
- `docs/erp/PORTAL_SIMPLE_FIRST_USABILITY_VALIDATION.md`

## Fresh validation

Approved Node 24.22.1, pinned pnpm 11.25.0, Next.js/eslint-config-next 16.4.3, React/React DOM 19.3.0 and unchanged installed/frozen dependencies. Commands use the retained local binaries; no installation or upgrade was run.

| Gate                                              | Actual result                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Complete ERP units                                | 103/103 across 19 files; all prior 86 retained, 17 new. Includes 120 mixed grant/MFA component compositions inside the five role tests.                                                                                                                                                                                 |
| Next type generation / TypeScript                 | Passed.                                                                                                                                                                                                                                                                                                                 |
| ESLint                                            | Passed, zero warnings.                                                                                                                                                                                                                                                                                                  |
| Full repository Prettier                          | Passed across the full repository; final report formatting rechecked.                                                                                                                                                                                                                                                   |
| Native ERP production build                       | Passed with the final application source, native Turbopack, exit 0.                                                                                                                                                                                                                                                     |
| Simple-first responsive/browser                   | 30 role/width compositions; group Enter/Space/focus, one-open behavior, current path, Back/Forward, all permitted-link reachability, critical workflows, no duplicate URLs, 44px targets, Escape/focus return, short drawer scroll, long/empty/error/loading states and reduced motion passed.                          |
| Simple-first axe                                  | 40 scans, zero violations.                                                                                                                                                                                                                                                                                              |
| Preserved Phase 1 browser suite                   | Passed; six widths, five role compositions, drawer/keyboard/query/history/confirmation checks and 20 axe scans.                                                                                                                                                                                                         |
| Preserved Teacher Phase 2 browser suite           | Passed all 24 screen/width compositions, states, keyboard and original intercepted form-contract checks; 24 axe scans, zero violations.                                                                                                                                                                                 |
| Total automated axe                               | 84 clean scans; automated coverage is not complete WCAG certification.                                                                                                                                                                                                                                                  |
| Source/media/CI policy                            | Passed: approved assets, 932-file source/repository audit and unchanged CI configuration policy.                                                                                                                                                                                                                        |
| Source and artifact privacy                       | 932 maintained source files and complete tracked diff: zero redacted secret-scan findings. 776 build files and 38 trace manifests: zero known fixture/test-secret or private runtime/trace findings.                                                                                                                    |
| Original-source/dependency/media/Git preservation | All 919 pre-existing maintained files outside this 13-path scope are byte-identical. All 655 original website source hashes, its HEAD/status and the clean integration checkout are unchanged. Three ERP report assets match their manifest; dependencies/media/backend/guards are unchanged. No staging or new commit. |

AST/source equivalence checks verify the original grant-bearing catalogue, MFA notification visibility, session expiry, logout/CSRF, drawer focus/dismissal callbacks, domain API/action/confirmation helpers, native input/clone props and dashboard event handlers. Removing the two moved Link elements leaves TeacherOverview's remaining source exactly equivalent after whitespace normalization: the reads, cap, lessons and source states remain. All navigation targets still resolve to existing application page files.

Final visual review also caught a legacy generic-fixture inconsistency: Staff was shown a timetable shortcut despite lacking schedule.read. The production server already filters journeys correctly. New typed Simple-first fixtures mirror its actual catalogue/grant filter and keep published learning widgets consistent; two fixture regressions prevent that misleading example. Matching before/after screens were recaptured from the preserved baseline/current components with those fixtures. Superseded generic-fixture captures remain in ignored evidence and are not the final role-specific comparison. Existing historical Phase 1/Teacher harnesses remain independent component regressions, not authenticated authorization evidence.

The new history test initially expected a closed menu after Back even though the user had manually opened that section before leaving; it now checks restoration of that choice plus Forward's active-page exposure. The old harness's initial Account ancestor query was corrected to a relative ancestor lookup. The initial required-marker placement changed exact label text used by existing regressions; moving it outside the label preserved that contract. Native validation, original assertions and authority were not weakened. These setup findings are retained in local logs alongside the final successful runs.

Unit/build runs use the existing immutable socket-denial guard, with a preflight proving rejection of all eight protected connect call forms. Synthetic parser configuration never connects to its URI. The browser review has no ERP authority and intercepts all requests. No fixture writer, migration, real form submission, private-data import or protected service operation was performed.

## Security, preservation and acceptance limits

Authentication/MFA, sessions, grants, database guards, backend APIs, schemas, academic release/calculation rules, financial controls, approvals/audit, private attachments, seven-day editing policy, manifests, lockfile and PR routing remain untouched. No private website people/maintenance data was imported. No public source photograph was added or changed.

The original website's 111 records, 34 approved assets, 59 frozen bindings, private authorization and protected services are outside this task. No database connection or write occurred; counts were not freshly queried. No assertion about current service uptime or fresh authenticated privacy acceptance is inferred from source checks.

No staging, commit, push, PR creation/change, merge, rebase or deployment occurred. PR #2 was not modified. The existing stacked-PR routing-policy issue remains unresolved and is not bypassed. Online vulnerability audit, hosted CI and authenticated sign-in/MFA/five-role/database-backed tests were not run against this uncommitted candidate. Use an approved isolated runtime with fresh synthetic data for that acceptance; never substitute the retained website MongoDB.

## Remaining usability weaknesses and next Student slice

A real-user walkthrough with authorized Principal, Teacher, Student, Clerk and Staff representatives is still needed, particularly for users unfamiliar with ERP terminology. Terms such as Khata, source IDs and detailed module policies remain where they identify real records or safeguards. No partial Urdu translation was introduced. Larger real task lists and academic/financial data still need isolated-runtime visual acceptance. The shared required-marker change deserves a broader authenticated form sweep across modules before release, even though native props/helpers and the existing synthetic confirmation/Teacher flows pass.

Continue Student Phase 3 as a bounded presentation slice: own timetable → published diary/homework → own submission state/deadline/feedback → released results. Reuse the now-discoverable Academics menu and existing source/status patterns, preserve enrollment/audience/file ownership and the difference between NotRecorded, Absent, Exempt and genuine zero results. Preserve native grading math and release history. Fee/account calculations and financial redesign remain separate. First establish exact-candidate isolated authenticated acceptance; synthetic presentation evidence must remain clearly distinguished from real sessions.
