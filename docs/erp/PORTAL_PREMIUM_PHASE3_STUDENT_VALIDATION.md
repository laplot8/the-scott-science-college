# Premium ERP Phase 3 — Simple Student experience

29 October 2026. Presentation-only continuation on `feature/erp-portal-premium-uiux`, base `75900ea185aab525dd23b568df43042b4b560ca7`. Preserve the accepted 27-path Phase 1/Teacher/Simple-first candidate. No authenticated runtime or institutional acceptance is claimed.

## Actual audit and feature inventory

The existing Student dashboard already exposes server-granted profile, timetable, learning, assessment, attendance, fees and communication journeys. Their general catalogue order placed profile/attendance before homework and results. The existing timetable already supplies published lesson occurrences, dates, section, subject, time, teacher and optional room, plus filters, week navigation, list and print modes. Its generic Student rendering lacked the readable Phase 2 day rail and lesson composition.

`/learning` already combines diary, homework, materials and own submissions. It supplies published records within the server-checked dated enrolled audience, publication/deadline timestamps, subject grouping, date/kind/search/sort filters and 20-record pagination. Assignments support own draft creation, revision, explicit confirmed submission and qualitative Teacher feedback. A draft is not a submission. Private files retain clean/quarantine gates. No separate Homework, Diary or Submissions page exists; the dashboard names the combined destination honestly rather than inventing routes or unsupported query shortcuts.

`/assessments` selects Student mode from the actual server DTO. Students can filter their own published result history by date, subject and current/all historical publications, refresh, and download each authorized published sheet. Existing results distinguish Scored (including zero), NotRecorded, Absent and Exempt; missing configured grading remains pending. The original wide table was difficult to read on mobile, and its raw `PolicyPending` wording was technical. No draft/unreleased assessment is added to this view.

## Implemented presentation

- Student dashboard: “My student dashboard,” existing academic tasks ordered first, then all other existing journeys/account. Plain descriptive links and the unchanged sidebar remain. No action is inferred from a displayed role name.
- Daily context: at most two returned published lessons plus existing diary/deadline widgets and up to four own submission statuses. Source reads use the unchanged abortable `useDomainView` pipeline and actual `schedule.read`/`learning.read` grants. Broader teaching/monitor/manage compositions remain outside this Student dashboard presentation; learning content additionally requires the source's Student binding. Submission statuses require current-user ownership. Independent loading/error/retry states withhold stale facts. The page/cap limitations and distinction from overview date filters are explicit. Results remain reachable through existing journeys and source KPI cards without an extra results request.
- Timetable: reuses existing `TeachingTimetable`/`TeachingLesson` as read-only presentation for the verified Student composition. All seven days, original data/order, timezone, date boundaries, filtering, print and list behavior remain. Admin and Teacher predicates are unchanged; `studying` is presentation only.
- Learning: scoped readable cards, “Homework” presentation for Assignment, original state badge, class/subject definitions, published date and clear submission-deadline wording. Own submissions display the actual state, draft-not-submitted guidance, original reference, attempt/timestamps and feedback. All existing labels, forms, handlers, cutoff notices, actions and attachment guards remain.
- Results: one semantic, captioned table with explicit row/header/cell roles remains. The rows read as compact cards with visible cell labels. Hidden duplicate tables are not used. Accessible zero-score cell text remains exactly `0.00 / 100.00`; marks and totals use the original formatter. “Not recorded” and “Grade pending” are presentation wording only. Publication IDs/version/order, source summary, filters and download URLs remain. Loading/error states withhold stale result rows.
- Styling: one Student-specific stylesheet reuses Scott navy/royal blue/sky/ivory tokens and existing licensed Source Sans 3 / Source Serif 4 faces. No dependencies, media, icons or fonts were added. Informational cards have no fake clickable affordance. Original shell/navigation, Teacher styles and global rules are preserved.

Daily context adds up to two read-only source requests to a qualified Student dashboard, only with their corresponding grants. It does not add polling, mutation, backend contracts or permissions. Authentication and all server filtering still decide access.

## Exact Phase 3 inventory

Seven existing paths changed relative to the accepted 27-path candidate:

1. `apps/erp/src/app/dashboard/page.tsx`
2. `apps/erp/src/app/layout.tsx`
3. `apps/erp/src/app/timetable/page.tsx`
4. `apps/erp/src/components/dashboard-workspace.tsx`
5. `apps/erp/src/components/scheduling-workspace.tsx`
6. `apps/erp/src/components/learning-workspace.tsx`
7. `apps/erp/src/components/assessment-workspace.tsx`

Seven new paths:

1. `apps/erp/src/app/student-presentation.css`
2. `apps/erp/src/components/student-overview.tsx`
3. `apps/erp/src/components/student-results.tsx`
4. `apps/erp/tests/presentation/student-fixtures.ts`
5. `apps/erp/tests/presentation/student-review.mjs`
6. `apps/erp/tests/unit/student-presentation.test.tsx`
7. `docs/erp/PORTAL_PREMIUM_PHASE3_STUDENT_VALIDATION.md`

Phase 3 is 14 paths; cumulative candidate is 35 paths. Six of the seven modified paths were already in the prior candidate; assessment-workspace was previously clean. An exact cumulative SHA-256 inventory is retained in ignored local evidence. Existing prior work is retained, not reset or staged.

## Genuine synthetic before/after evidence

Captures use installed sandboxed Chrome, DPR 1, 960px viewport height, actual components/styles and real read hooks. Only test navigation adapters and explicitly synthetic intercepted DTOs are supplied; all APIs are denied by the ephemeral backing server, and unexpected requests fail the harness. A single synthetic submission POST is intercepted and rejected in the browser to verify the original version/confirmation/CSRF/idempotency payload and deadline-error feedback; it never reaches a backend or writes data.

Original source bytes for the changed existing components/layout are hash-verified and replayed in-memory for baseline captures. The working source is never rolled back for screenshots. The unchanged navigation snapshot was verified against the original source manifest before recovering a missing harness prerequisite. Snapshots of all prior accepted evidence are retained.

Evidence directory: `.local/portal-student-phase3-simple/`. It is ignored/private, not part of a proposed Git publication. Five actual screens—dashboard, timetable, learning, own submission and results—are captured before and after at 320/360/390/768/1024/1440px (30 matching pairs). Additional state, focus and rejected/reviewed submission captures are retained. The screens are labeled synthetic and do not imply real student records or authenticated access.

### Priority screenshot pairs

| Screen     | Mobile before → after                                                                                                                                       | Desktop before → after                                                                                                                                        |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| dashboard  | [before](../../.local/portal-student-phase3-simple/before/dashboard-390.png) → [after](../../.local/portal-student-phase3-simple/after/dashboard-390.png)   | [before](../../.local/portal-student-phase3-simple/before/dashboard-1440.png) → [after](../../.local/portal-student-phase3-simple/after/dashboard-1440.png)   |
| timetable  | [before](../../.local/portal-student-phase3-simple/before/timetable-390.png) → [after](../../.local/portal-student-phase3-simple/after/timetable-390.png)   | [before](../../.local/portal-student-phase3-simple/before/timetable-1440.png) → [after](../../.local/portal-student-phase3-simple/after/timetable-1440.png)   |
| learning   | [before](../../.local/portal-student-phase3-simple/before/learning-390.png) → [after](../../.local/portal-student-phase3-simple/after/learning-390.png)     | [before](../../.local/portal-student-phase3-simple/before/learning-1440.png) → [after](../../.local/portal-student-phase3-simple/after/learning-1440.png)     |
| submission | [before](../../.local/portal-student-phase3-simple/before/submission-390.png) → [after](../../.local/portal-student-phase3-simple/after/submission-390.png) | [before](../../.local/portal-student-phase3-simple/before/submission-1440.png) → [after](../../.local/portal-student-phase3-simple/after/submission-1440.png) |
| results    | [before](../../.local/portal-student-phase3-simple/before/results-390.png) → [after](../../.local/portal-student-phase3-simple/after/results-390.png)       | [before](../../.local/portal-student-phase3-simple/before/results-1440.png) → [after](../../.local/portal-student-phase3-simple/after/results-1440.png)       |

Visual inspection found and corrected an inherited 70dvh table-container cap when rows became cards; the final Student result region encloses every row, with a browser assertion placing the footer below the result table. Adjacent result actions now have breathing room. The mobile headline/body remain readable, source facts wrap, original unknown-room fallback stays honest, and neutral cards remain informational.

### First meaningful dashboard task positions

Coordinates are CSS pixels from the viewport top, including the same synthetic review banner and retained shell. Before's first general task was profile; after's first task is timetable. The extra readable typography changes the first-general-link position slightly; it is not claimed as a universal height reduction. Academic tasks are discoverable in the initial 960px viewport without opening the menu. Homework, diary and own submissions share the real Learning route.

| Width | Before first general task Y | After first general task Y | Before timetable Y | After timetable Y |
| ----- | --------------------------- | -------------------------- | ------------------ | ----------------- |
| 320   | 612.91                      | 630.72                     | 656.91             | 630.72            |
| 360   | 638.91                      | 648.72                     | 682.91             | 648.72            |
| 390   | 638.91                      | 648.72                     | 682.91             | 648.72            |
| 768   | 540.42                      | 543.84                     | 540.42             | 543.84            |
| 1024  | 490.31                      | 493.73                     | 490.31             | 493.73            |
| 1440  | 496.83                      | 500.25                     | 496.83             | 500.25            |

Homework and result task positions (same conditions):

| Width | Before Learning Y | After Learning Y | Before Results Y | After Results Y |
| ----- | ----------------- | ---------------- | ---------------- | --------------- |
| 320   | 744.91            | 674.72           | 788.91           | 718.72          |
| 360   | 770.91            | 692.72           | 814.91           | 736.72          |
| 390   | 770.91            | 692.72           | 814.91           | 736.72          |
| 768   | 584.42            | 543.84           | 628.42           | 587.84          |
| 1024  | 534.31            | 493.73           | 578.31           | 537.73          |
| 1440  | 540.83            | 500.25           | 584.83           | 544.25          |

## Fresh validation

All safe applicable local gates below passed against the final Student candidate. Approved Node.js 24.22.1 and pinned pnpm 11.25.0 were verified; tools were invoked directly through the installed CLIs. Next.js/eslint-config-next 16.4.3, React/React DOM 19.3.0, dependencies and lockfile remain unchanged. No install command was used.

| Gate                                  | Actual result                                                                                                                                                                                                                                                                 |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full ERP unit/security suite          | **117 tests in 20 files passed**, including 14 new Student cases; all prior 103 retained cases pass.                                                                                                                                                                          |
| Type generation and strict TypeScript | `next typegen` and `tsc --noEmit` passed.                                                                                                                                                                                                                                     |
| ESLint                                | `eslint . --max-warnings 0` passed.                                                                                                                                                                                                                                           |
| Repository formatting                 | Full `prettier --check .` passed; no unrelated file was auto-formatted.                                                                                                                                                                                                       |
| Source/media/CI integrity policy      | Existing `check-public-assets.mjs`, `audit-repository.mjs`, `validate-ci.mjs` passed.                                                                                                                                                                                         |
| Native ERP production build           | Next.js 16.4.3 default Turbopack build passed, including its TypeScript step and static generation. No bundler override or dependency change.                                                                                                                                 |
| Student component browser             | Five screens × six widths: **30 cases**; **42 axe scans**, including 12 empty/error/loading/long scenarios; no violations, overflow, page errors or unexpected requests.                                                                                                      |
| Phase 1 component regression          | All retained cases pass, **20 axe scans**, zero violations/page errors.                                                                                                                                                                                                       |
| Teacher Phase 2 regression            | Four screens × six widths: **24 cases / 24 axe scans**, zero violations, overflow, unexpected requests or page errors.                                                                                                                                                        |
| Simple-first role regression          | Five roles × six widths: **30 cases / 40 axe scans**, zero violations, overflow, unexpected requests or page errors.                                                                                                                                                          |
| Total accessibility scans             | **126 axe scans**, zero reported violations; automated results are not formal assistive-technology acceptance.                                                                                                                                                                |
| Source/privacy scans                  | Reviewed **939 source paths**; verified release Gitleaks 8.30.1 source-export and tracked-diff scans report zero findings; no private evidence or runtime values exported. Student files contain no operator paths or connection credentials.                                 |
| Deployable artifact checks            | **706 server/static files and 38 trace manifests** checked: no known private/test fixture payloads, synthetic build credentials or private runtime/presentation trace entries. Standalone output is not configured; no separate standalone-runtime pass is claimed.           |
| Preservation                          | **925 of 932 pre-existing Portal paths unchanged** outside the seven existing Phase 3 paths. All **655 original website source hashes** and exact Git state unchanged; integration checkout remains clean at the original base. All six report-asset-related paths unchanged. |
| Git boundary                          | 35 cumulative unstaged/untracked paths, zero staged files, same branch/HEAD, no commit/push/PR/merge/deployment. `git diff --check` passes.                                                                                                                                   |

Browser checks also enforce 44×44px minimum visible Student controls (checkboxes use their full associated label target), exact zero-score cell semantics, footer clearance, list-region focus/ArrowRight scrolling, week navigation, mobile active-route visibility/Escape focus return, search/reset, both pagination directions, clean-file-only links, blocked quarantine links, original confirmed submission payload/CSRF/idempotency with an intercepted rejection, source feedback, result filtering/focus and reduced motion. Disabled controls retain their original predicates. Keyboard/drawer behavior is additionally exercised by the preserved role suites. No browser test sends a mutation to a real backend.

Unit/static/build checks use the retained immutable validation socket-denial guard. Synthetic parser-valid build configuration is not a provisioned database; connections to the protected database and other external endpoints are denied. The native build was not started as a service. Existing deployable output remains local/ignored.

Development iterations were retained honestly: initial baseline preparation lacked a saved navigation snapshot (recovered only after hash comparison); the new synthetic locator initially assumed a separate title element instead of the existing table cell; fixtures needed required undefined timestamp fields and an optional-profile type correction. These were new test-harness/type issues, not weakened application assertions. Screenshot review then exposed the inherited result-region height cap, fixed within Student CSS with a new footer-clearance assertion. A final submission-preview cap note and unit case make the four-status limit explicit. All final gates above were rerun after the applicable corrections; original test thresholds and security assertions were not weakened.

Final machine-readable logs, source/functionality comparisons, hashes, redacted scans and screenshots live only in ignored `.local/portal-student-phase3-simple/`. Original accepted Phase 1/Teacher/Simple-first captures remain separately retained there.

## Functionality and privacy preservation

The comparison to the pre-Student source verifies all original event-handler ASTs: dashboard 6, scheduling 22, learning 19, assessments 10; original effects, mutation/attachment helpers and non-Student assessment branch remain equivalent. Server pageSession/moduleSession calls remain exact. All other prior 932 source paths outside the seven approved existing paths are hash-checked; unchanged server/API/auth, dependency/lockfile, workflow/routing guard, website/media and previous Teacher/Principal files are separately verified.

No database is connected, recounted or written. The retained 111 records, 34 approved college assets, 59 frozen bindings and private receipt are protected by leaving the original website checkout and services untouched. No fresh database-hash claim is made. No service on the protected ports is restarted or contacted. No installation, Git index write, commit, push, PR modification, merge or deployment is performed.

## Remaining acceptance and next phase

Authenticated Student acceptance remains pending an explicitly authorized isolated CI/runtime against this exact candidate. Run actual login/MFA, own-person/enrollment/direct-route denials, mixed-role grants, published and historical results/PDF downloads, cutoff/late/revision history and clean/quarantine attachment cases there. Use a fresh isolated guest/CI database with original ERP guards; never the owner's retained website database. Existing authenticated browser selectors from before Simple-first still use some former navigation wording; review those selectors separately in that environment without weakening assertions. Component tests do not certify session/authentication, true backend denial, PDF generation or database behavior.

Current-candidate Firefox/WebKit, formal assistive-technology reading, real mobile touch/iOS focus behavior, institutional usability acceptance and real-network performance remain unverified. The dashboard gains read requests and source context, so it is intentionally longer below the prioritized tasks; existing metrics/queue/filters have not been erased to shorten it. Native results table semantics are checked in Chrome and should receive screen-reader acceptance in the isolated review.

No Phase 4 work or publication is included. Recommended next slice: Clerk's existing student/registry lookup and fee-receipt workflow—plain search/context, readable source records, clear confirmed actions and empty/error states—preserving grants, exact money, independent approvals, audit history and financial calculations. Begin with a source/UI audit after owner review of Student Phase 3.
