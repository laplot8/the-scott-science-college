# ERP Portal Premium UI/UX — Phase 1

## Scope and status

Implemented locally on `feature/erp-portal-premium-uiux` in the separate `scott-erp-portal-uiux` clone. Verified private remote integration tip before cloning: `75900ea185aab525dd23b568df43042b4b560ca7`. PR #2 remains Draft, with unchanged base `feature/erp-local-demo` at `61848e10ca39deea91fdacfb6c778eb4fced0247`. No commit, staging, push, PR change, merge or deployment is part of this phase.

The source implementation and database-free component acceptance are complete. Authenticated end-to-end and live dashboard acceptance remain pending a verified isolated ERP environment. The six green integration-branch CI jobs are baseline evidence, not CI validation of this uncommitted candidate.

## Current source audit

Phase 16 already supplies WorkspaceShell, grant-filtered SessionNavigation, grouped routes, active-page semantics, real notifications/logout/session expiry, URL filters with history, responsive forms/tables, native confirmations, status badges, reduced motion and print handling. These were extended rather than rebuilt. The Principal dashboard already reads canonical authorized sources; there is no reason to fabricate metrics or add charts without a supported data source.

P0: no new security defect established by this presentation audit. Existing server permissions remain decisive.

P1 usability improvements selected:

- The valid mobile disclosure opened in document flow and pushed the dashboard down. A native modal drawer now keeps navigation independently scrollable, makes background content inert, closes on Escape, explicitly cycles boundary focus and restores its trigger. Breakpoint changes close/reset the drawer. Native modal behavior is not an authorization boundary.
- Exception search appeared before the overview and cards, making its scope unclear. It is now grouped with the exception count and table; existing query keys, debounce, history, pagination and API remain unchanged.
- The desktop filter occupied multiple rows even with ample space. Four native fields share a desktop row, two columns are used on medium/mobile widths when practical, and 320px uses one column so dates remain readable.

P2 presentation improvements selected:

- Identical navigation markers were hard to distinguish. Consistent decorative native SVG symbols now support the unchanged text labels and routes. No icon library was installed.
- Role context was scattered and repeated. The breadcrumb/topbar now presents actual assigned roles, and the duplicate dashboard role sentence is removed. The selected overview role remains distinct from the assigned-role list.
- Scott navy/royal blue/ivory tokens, restrained surface borders, 10–14px corners, tabular metric values, compact type and explicit link targets improve the shared operational hierarchy. Informational card surfaces are not made clickable; only actual actions/links receive interaction feedback.

Existing strengths preserved: all six baseline widths already had no page overflow; the old disclosure was keyboard accessible; notification endpoints and server grants already existed. These are improvements, not claims that working baseline features were broken. Desktop icon-only collapse and group collapsing are deferred: the readable short groups and action-rich inbox do not require a second navigation mode in Phase 1.

## Exact file inventory

- `apps/erp/src/app/dashboard/page.tsx`
- `apps/erp/src/app/globals.css`
- `apps/erp/src/components/workspace-navigation.tsx`
- `apps/erp/src/components/workspace-shell.tsx`
- `apps/erp/src/components/dashboard-workspace.tsx`
- `apps/erp/src/components/workspace-icon.tsx`
- `apps/erp/tests/presentation/fixtures.ts`
- `apps/erp/tests/presentation/portal-review.mjs`
- `apps/erp/tests/unit/workspace-presentation.test.tsx`
- `docs/erp/PORTAL_PREMIUM_PHASE1_VALIDATION.md`

No website source, manifests, lockfile, API route, server service, database guard, schema/migration, financial calculation, report authorization, MFA/session implementation or audit logging was changed. The navigation uses the same current-action predicates and original destinations; logout and session-expiry behavior are retained.

## Visual evidence and responsive geometry

All captures use installed Chrome with its sandbox enabled, DPR 1 and a 960px-high viewport. They render actual ERP components and stylesheet in a test-only bundle with clearly labeled synthetic fixtures. No authenticated session, production authority, database or ERP API is available. The harness rejects all API and external requests, binds an ephemeral loopback port, and closes its own browser/server after the run. No public test route was added.

Before/after images are ignored private evidence under `.local/portal-premium-phase1/{before,after}`. Retain the synthetic banner in review exports so these cannot be mistaken for published staff or live financial data.

| Width | Before: first summary card Y | After: first summary card Y | Earlier by |
| ----- | ---------------------------- | --------------------------- | ---------- |
| 320   | 1162.98px                    | 989.91px                    | 173.08px   |
| 360   | 1139.89px                    | 861.91px                    | 277.98px   |
| 390   | 1119.89px                    | 861.91px                    | 257.98px   |
| 768   | 856.81px                     | 734.62px                    | 122.19px   |
| 1024  | 811.17px                     | 684.52px                    | 126.66px   |
| 1440  | 793.31px                     | 617.03px                    | 176.28px   |

All six widths have `document.scrollWidth === viewport width`. The narrower layout intentionally keeps native date controls and all labels readable. At 320px the first card still starts below the first 960px screen because filters stack; no above-the-fold claim is made. Full-page height is not used as a success target: larger real touch targets can increase downstream card/table height.

- [Desktop before](../../.local/portal-premium-phase1/before/principal-1440.png) / [desktop after](../../.local/portal-premium-phase1/after/principal-1440.png)
- [390px before](../../.local/portal-premium-phase1/before/principal-390.png) / [390px after](../../.local/portal-premium-phase1/after/principal-390.png)
- [390px navigation drawer](../../.local/portal-premium-phase1/after/drawer-390.png)
- [Existing confirmation dialog](../../.local/portal-premium-phase1/after/confirmation-390.png)
- Text-enlargement captures: `after/text200-720.png` and `after/text200-360.png`. The 360 CSS-pixel check also represents the reflow width of a 1440px desktop at 400% zoom; actual browser zoom and assistive-technology certification are not claimed.
- All five synthetic role compositions have 390px and 1440px screenshots. Empty, loading, error and long-label/source-ID states have 320px screenshots. Fixture values are confined to test files and absent from production bundles.

## Validation actually executed

Approved Node 24.22.1 and pinned pnpm 11.25.0; inherited Next.js 16.4.3 graph unchanged. Only the new clone's initially empty dependency directories were populated with `pnpm install --offline --frozen-lockfile --ignore-scripts`: 462 cached packages, no downloads or lifecycle scripts, no overwritten existing installation and no lockfile change.

- Complete ERP unit suite: **74 passed in 17 files**, including 13 added SSR presentation cases. Coverage includes five role compositions, grant-driven visibility instead of role-name inference, existing MFA-dependent controls, hydration-disabled actions, breadcrumb/heading hierarchy, exact data values/destinations, disabled pagination and honest loading/error/empty states.
- TypeScript (`next typegen` then `tsc --noEmit`), ESLint with zero warnings and repository Prettier: passed.
- Public-asset, source and CI policy audits: passed.
- Native ERP production build: passed. Validation uses synthetic configuration and an immutable pre-network socket guard; all eight protected connection forms were proven to throw before an OS connection. No fixture writer, migration, database query or original service started.
- Component browser acceptance: six widths (320, 360, 390, 768, 1024, 1440), five role compositions at 390/1440, four honest state compositions, long text, 200% text enlargement, reduced motion, query application, debounced search/history restoration, drawer resize reset, open/closed focus and Escape, confirmation initial focus/Escape/zero submissions/return focus: passed.
- **20 axe scans, zero violations** across the WCAG 2 A/AA, 2.1 AA and 2.2 AA tag set: six principal layouts, four open drawers and ten role/width layouts. Zero browser page errors and zero API/external requests. This is automated component evidence, not full WCAG certification.

The first harness run omitted the Next-supplied title; an explicit synthetic-review title fixed the harness, with the axe assertion unchanged. The first native drawer iteration allowed focus to leave at a keyboard boundary; explicit focus cycling following the existing confirmation convention fixed that real new-component issue. An unused test-runner import was removed to satisfy zero-warning ESLint. These were corrected and the checks rerun; no failing run is represented as passed.

Security/source/artifact preservation details are recorded in ignored `preservation.json`, `source-scan.json` and `artifact-privacy.json` alongside the browser results. No private operational log or credential is included in this maintained document.

## Remaining acceptance gates

- No verified isolated authenticated ERP runtime was provisioned locally. Current-candidate login, MFA, all server role denials, database integration, notifications delivery, report generation and real-data dashboard reconciliation were not rerun. Source guards are unchanged; prior integration CI passed at the base commit only.
- Current-candidate Firefox/WebKit, real touch-device behavior, formal screen-reader testing, real browser zoom, slow-network rendering and institutional user acceptance remain unverified. Chrome screenshots are genuine synthetic component captures.
- Before any future publication or readiness claim, run existing full ERP integration/browser suites and website regressions in the authorized isolated CI/runtime, inspect each job, and obtain owner approval for exact staging/commit/push. No security/runtime installation or permission change is implied by this phase.

## Phase 2 recommendations — not implemented

| Role      | Recommended bounded next slice                                                                                                       | Required preservation                                                                               |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Principal | Refine real academic/approval exception queues, source-basis labels and direct review journeys; prioritize actual operational needs. | Current grants, independent financial approval, report authority and source reconciliation.         |
| Teacher   | Compact timetable/diary/homework workflow, own teaching context and accessible mobile record actions.                                | Assigned-class scope, real seven-day cutoff, attachment protections and current schedule sources.   |
| Student   | Clarify own homework, released results and fee/account status; consistent empty and loading guidance.                                | Own-record boundaries, release gates and private guardian/student data.                             |
| Clerk     | Refine registry and fee/payroll tables, bounded filters, dense source selection and review confirmations.                            | Exact monetary arithmetic, current permissions, idempotency, approval separation and audit history. |
| Staff     | Improve own salary/replacement/leave information and readable status histories.                                                      | Own-payroll visibility, verified source history and existing claim/approval controls.               |

Start with authenticated validation of this shared foundation, then choose one real role workflow. Do not invent notifications, global search, reports, statistics or unavailable actions to fill the design.

## Final quality review and stacked Draft PR preparation

The exact ten-file candidate was reviewed again after Phase 1. All six widths and all five synthetic role compositions were inspected. The accepted sidebar hierarchy/icons, topbar role context, metric values, real destinations, native controls and honest empty/loading/error states are retained.

### Justified 320px-only refinement

The first card previously began at 1033.91px. Reducing only heading/body/filter padding and gaps below 360px moves it to **989.91px**, 44px earlier. All four fields and the submit button remain visible and at least 44px high; no font or touch target was reduced. Native date inputs remain full width. The card still starts below the 960px review viewport; the synthetic evidence banner is retained, and no above-the-fold claim is made.

The original three equal table columns fragmented action labels and long source identifiers at 320px. A 480px minimum table width now scrolls inside the existing focusable region, with a conditional visible help message. Actual ArrowRight scrolling, focus visibility, readable action columns and no page-wide overflow were verified. Empty tables do not show the scrolling hint. Above 359px the hint is visually hidden and table sizing is unchanged.

Principal screenshot PNG bytes at 360, 390, 768, 1024 and 1440px are identical to the accepted Phase 1 captures. The prior 320px capture and complete initial ten-file candidate are retained in ignored final-review evidence. This is a bounded refinement, not a redesign elsewhere.

Fresh acceptance on the final reviewed source: 74 ERP units, both TypeScript steps, zero-warning ESLint, repository formatting, source/media/CI policy checks, native production build, all component browser checks and 20 axe scans passed. Browser coverage additionally proves five role-specific mobile menu compositions, current-page semantics, grant-dependent Accounts/Fees/Payroll visibility, reachable account controls, unchanged query/history behavior, 320px control dimensions and keyboard table scrolling. The synthetic component review remains independent of real login/session/MFA authority.

### Verified ancestry and publication status

The authenticated private repository still has `feature/website-erp-uiux-integration` at `75900ea185aab525dd23b568df43042b4b560ca7`. PR #2 is still open and Draft with base `feature/erp-local-demo` at `61848e10ca39deea91fdacfb6c778eb4fced0247`. The new local branch points to that exact integration tip, with zero new commits and the ten-file working candidate; its remote branch does not exist. The current proposed comparison is the ten-file working candidate against this verified integration commit. A GitHub comparison cannot exist until a separately authorized commit and push.

**Source review: GO for owner consideration of an explicit ten-file commit. Stacked PR publication: NO-GO under the current routing policy.** No files are staged. Actual staged-content inspection is deferred until staging is authorized; the complete proposed source/content export is reviewed and scanned instead.

The existing unchanged `apps/erp/scripts/check-pr.mjs` rejects the requested source/base pair:

```text
feature/erp-portal-premium-uiux -> feature/website-erp-uiux-integration
Error: ERP features must target integration/erp
```

This was reproduced by running the original guard with only the proposed branch names. It would fail the ERP workflow before authenticated integration/browser validation. It is a release-routing policy conflict, not a server authorization defect. The guard, workflow and PR #2 have not been edited or bypassed.

A separate owner/maintainer decision is needed for an exact-pair stacked-PR exception in that guard, plus regression coverage. The proposal is to retain every original rule and permit only the additional pair named above. Preserve rejection of unrelated ERP branches targeting the website integration branch, missing context, ERP features targeting main/develop, and integration promotion to an unapproved destination. Preserve existing valid ERP-to-integration and develop-to-main routes. That future change expands the maintained file scope and must be reviewed and validated before publication; it is not included in this ten-file candidate.

### Exact proposed staging and exclusions

Only the ten paths in the inventory above are proposed for a future explicit-path staging operation. No `git add .` is proposed or executed. A SHA-256 manifest and source-only proposed-stage diff are retained privately for byte comparison after owner authorization. Before any future commit, compare actual staged names and bytes with that reviewed manifest, inspect the entire staged diff, and rerun secret scanning against the actual staged content.

Exclude `.local/**` (private evidence, test/build configuration, screenshots and PR preparation), `node_modules/**`, `apps/erp/.next/**`, generated type/cache files, `.env*` runtime values, `docs/evidence/**`, certificates, databases, backups and unrelated work. No private receipt, real staff/student payload, unpublished media or machine-specific path belongs in the proposed commit. Test fixtures in the inventory are explicitly synthetic and are never used to authorize production requests.

Proposed title: **Draft: Premium ERP Portal UI/UX Foundation**. Proposed source/base remain `feature/erp-portal-premium-uiux` -> `feature/website-erp-uiux-integration`; do not silently retarget this work to an ERP baseline branch. The prepared description explains the shell/dashboard changes, actual local tests, synthetic screenshot limits, pending authenticated validation and dependency on Draft PR #2. It is retained in ignored private PR-preparation evidence; no PR has been created or modified.

### Exact-candidate isolated CI plan

The existing GitHub-hosted workflows provide the approved isolated environment, but this uncommitted/unpushed candidate is unavailable there. Do not dispatch a baseline workflow and claim it tested these files. Once the routing-policy conflict is separately resolved and exact publication is authorized:

1. Recheck repository privacy, PR #2 and the source/base tips. If the integration base moved, stop and review ancestry; do not automatically merge or rebase.
2. Stage only a separately approved exact inventory, review actual staged content and scan it; commit and push normally to the portal branch, then create a separate Draft PR against the website integration branch. Do not change PR #2.
3. Verify each run's `head_sha` equals the actual portal commit. The existing ERP pull-request path filter matches these `apps/erp` changes; the website workflow also runs on pull requests.
4. In the fresh hosted VM, keep the original authenticated replica-set database identity and guards, isolated test origins, synthetic accounts, MFA, CSRF, report sandboxing, financial controls and local mail sink unchanged. Its loopback belongs to the CI VM; never target the owner's Mac database. Do not copy owner data, receipts or credentials.
5. Run the existing ERP unit/integration suite, both browser shards (57 baseline identities), integrity/restore/security inventory checks, both application builds and all website regressions/security checks. Inspect every job and exact counts; prior 214 ERP integration cases and 57 browser cases are baseline expectations, not current-candidate passes. The new synthetic component harness uses installed Chrome locally; no CI dependency or workflow modification is proposed in this slice.
6. Keep the new PR Draft until actual login, MFA, five-role direct-route denials, notification/report behavior and current dashboard reconciliation pass against the candidate. Failure must be reported without skipping tests or changing authority. No deployment or merge follows automatically.

### First Phase 2 workflow recommendation

After authenticated acceptance of this foundation, start with **Teacher: timetable to diary/homework**. It is a frequent existing workflow that can test the shared navigation, filters, forms and mobile records together. Preserve assigned-class scope, immutable schedule sources, the actual seven-day edit cutoff and private attachments. Financial and approval workflow redesign should remain a separately reviewed slice. No Phase 2 implementation is included here.
