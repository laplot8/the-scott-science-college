# Prompts 15 and 16 — Faculty and Careers

Completed locally on 15 October 2026 in the existing Next.js application. The supplied prompts define implementation requirements; they do not approve institutional facts, appointments, photographs or vacancies. The ivory/ink/blue design, original source audit and earlier functionality are preserved. Stop before Prompt 17. No deployment, commit, destructive migration or genuine vacancy publication is claimed.

## Result

`/faculty` now provides server-rendered academic profiles and appropriate leadership groups, literal search, verified department filters, pagination, contact assistance and distinct empty/no-match/error/loading states. Cards omit unknown fields and unavailable portraits. Current appointment, designation, department, source evidence, consent, effective publication and verification expiry gate every public profile, including Home and About. Person data describes only visible verified profiles; private contacts and source evidence are excluded from public APIs.

`/careers` now provides server-rendered active vacancy cards with category, campus/location, employment type, posting and closing dates, real filters and working detail destinations. Empty ordinary data displays **No current openings**. Draft, closed, expired, archived and unapproved roles cannot appear as active or resolve through the detail route. `/careers/[slug]` gives requirements and confirmed recruitment guidance with working Contact assistance. It explicitly discloses that online job applications and CV uploads are unavailable; that workflow belongs to Prompt 17. No unverified benefits, salaries, educational approach or workplace claims are invented.

The secured Faculty/Vacancy desks support drafts, review, Admin-only approval, publication/withdrawal and reversible archival. Strict server schemas, same-origin requests, size limits, durable rate limits and optimistic versions apply. Ordinary edits invalidate factual approval. Portrait publication needs both per-profile permission and the existing approved media/file integrity checks. Withdrawal takes effect on a fresh request across relevant pages and sitemap. Shared design components and CSS provide responsive layouts without a second application.

The legacy browser audit observed 23 roster entries and a generic careers form without a verifiable vacancy. Names, source role/qualification text and image references were imported as **private unverified drafts**; no email addresses or portrait files were imported. The import is additive and repeatable. Real publication still requires college confirmation, current employment/qualification verification and image rights/consent. Operational details are in [PEOPLE_AND_CAREERS.md](PEOPLE_AND_CAREERS.md).

## Commands and actual outcomes

| Command                                                                    | Outcome                                                                                                                         |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm test`                                                                | 34 tests passed in 9 files; final run 2.19s                                                                                     |
| `pnpm test:integration`                                                    | 37 tests passed in 8 files; final run 5.64s                                                                                     |
| `pnpm test:directory`                                                      | 5 browser tests passed; final run 1.3m                                                                                          |
| `pnpm test:news`                                                           | 4 browser tests passed; 45.3s                                                                                                   |
| `pnpm test:media`                                                          | 5 browser tests passed; 1.1m                                                                                                    |
| `pnpm test:contact-programs`                                               | 5 browser tests passed; 42.3s                                                                                                   |
| `pnpm test:program-admissions`                                             | 4 browser tests passed; 1.0m                                                                                                    |
| `pnpm test:intake`                                                         | 4 browser tests passed; 27.6s                                                                                                   |
| `pnpm test:e2e`                                                            | 12 browser tests passed; 54.5s                                                                                                  |
| `pnpm typecheck`                                                           | Next route generation and TypeScript passed; final build also passed TypeScript                                                 |
| `pnpm lint`                                                                | Passed with zero warnings                                                                                                       |
| `pnpm format:check`                                                        | All matched files passed; final documentation formatting checked separately                                                     |
| `pnpm build`                                                               | Final standalone build passed: compilation 2.3s, TypeScript 4.6s, 24 static generation tasks; new public pages and APIs dynamic |
| `pnpm seed`                                                                | Additive indexes built successfully; no records erased or college facts approved                                                |
| `pnpm --filter @scott/web faculty:import-legacy`                           | First run: 23 drafts created, zero public records/portrait files. Repeat: zero created, 23 existing drafts preserved            |
| `node --env-file=apps/web/.env.local .local/phase15-production-checks.mjs` | 51/51 standalone checks passed against ordinary port 3000 and isolated synthetic port 3600                                      |

Total: **110 automated tests passed** (34 unit + 37 integration + 39 browser), plus **51 production checks**. Browser suites ran sequentially against real local MongoDB; earlier admission/contact regressions also used local Mailpit. No external inbox delivery, hosted CI/Docker execution, performance benchmark or manual accessibility certification is claimed. CI includes the directory suite. No dependencies were added or upgraded.

Production checks verify actual status codes, one H1, canonical/social metadata, preview noindex, approval/privacy gates, literal queries, no-store public APIs, anonymous CMS rejection, live vacancy detail, closed/private 404s, sitemap exclusions and approved synthetic image bytes. Saved results contain safe check names and aggregate counts, not credentials or session tokens: [production-checks.json](evidence/phase-15-16/production-checks.json).

## Acceptance checks and fixed regressions

- Contracts reject unexpected private fields, markup/control characters, query operators, malformed dates and out-of-range values. Query matching treats user input literally. Malformed previously stored records are safely omitted rather than rendered or leaked.
- Integration acceptance covers faculty consent/current appointment/expiry across Faculty, Home and About; private field omission; vacancy completeness, scheduled release, closure and expiry; detail/sitemap approval gates; Admin versus Editor; stale versions and concurrent updates; retained archival.
- Browser acceptance covers search/facets/pagination, correct empty and no-match states, metadata/Person data, approved image removal, full authenticated draft/review/publication/withdrawal flows, real contact links and immediate hiding of a closed vacancy. Mobile/desktop layouts pass at 360, 390, 768, 1024 and 1440 CSS pixels without horizontal overflow. Automated axe/keyboard checks pass on the exercised directory/detail states.
- A real editor bug was fixed: archival previously validated unsaved form content and could prevent archiving a saved record. Archival now sends only the persisted version; a regression enters invalid unsaved markup, archives successfully and verifies the database record is retained. Review/withdrawal feedback and closed-job publication feedback accurately describe visibility.
- The screenshot helper now scrolls each main image into view and waits for loaded bytes before capture. Its TypeScript guard explicitly checks `HTMLImageElement`; an initial production build caught the overly broad element type, and the corrected final build passed.
- Development test logs contain a portrait LCP warning and the existing intentional missing-demo-image 404. Assertions passed; these are not represented as a production performance result.

## Actual database outage and recovery

The owned local MongoDB process was stopped gracefully after production smoke. `/api/health` returned 503 with a safe database-unavailable response. Reloading both pages in the native browser showed **Content is temporarily unavailable** and a functioning **Retry** control, instead of falsely reporting an empty directory. MongoDB was restarted on the same preserved data directory; health returned 200. Clicking Retry restored the correct withheld faculty and no-openings views. The four accessibility-tree captures and [database-recovery.json](evidence/phase-15-16/database-recovery.json) preserve this actual outage/recovery evidence. No database was deleted or recreated.

## Screenshots and content limits

There are **34 bitmap captures**: 29 full-page Playwright PNGs, four native legacy audit JPEGs and one native ordinary Faculty viewport JPEG. The responsive matrix includes empty/populated Faculty and Careers plus vacancy detail at all five widths, filtered results and both CMS states. Exact dimensions, capture timestamps, provenance and approval limits are in [captures.json](evidence/phase-15-16/captures.json); every capture is linked in [SCREENSHOTS.md](evidence/SCREENSHOTS.md).

Native browser screenshots succeeded for the legacy pages and one local Faculty viewport. Further native local captures failed with `Unable to capture screenshot`, including a fresh visible tab; full-page Playwright captures remain available for every new page. Native browser accessibility inspection independently verified production outage and Retry recovery. No failed capture is counted or described as a successful screenshot.

Populated previews use explicitly labelled synthetic people/vacancies in isolated test databases and a code-generated geometric image. They establish layout and behavior only. The ordinary database contains 23 private legacy drafts, **zero approved public profiles, zero vacancies and zero applications**. All five retained directory fixture databases have disabled synthetic editorial accounts. No actual college profile, portrait, recruitment fact or new admissions policy was approved. The original legacy audit and all retained databases remain intact.

## Exact changed files and next phase

Final evidence validation found 232 screenshot-index links with zero missing files, 34 current-phase bitmaps, 45 authored files and one generated Next reference, with zero missing source files. Formatting passed after the report update. Owned production/test web, MongoDB and Mailpit services were stopped; no listeners remained on the checked phase ports. See [final-evidence-check.json](evidence/phase-15-16/final-evidence-check.json).

[source-files.json](evidence/phase-15-16/source-files.json) lists every source/configuration/documentation file changed in this phase, with the generated Next type reference identified separately. Evidence bitmaps/transcripts/results are inventoried independently; prior regression captures refreshed by the passing suites are listed in [regression-captures-refreshed.json](evidence/phase-15-16/regression-captures-refreshed.json). The ignored local production-check helper is an execution aid rather than application source. The repository began without a tracked source baseline, so this is a phase timestamp inventory, not a claimed Git diff.

No blocking implementation failure remains. College fact/media/canonical-domain approval and production configuration remain prerequisites to real publication. The recommended next stage is Prompt 17, only after user authorization. Job application/upload behavior has not been implemented in this phase.
