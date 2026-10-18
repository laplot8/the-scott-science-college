# Prompts 11 and 12 — Individual programs and Admissions overview

15 October 2026, local workspace. This report covers the supplied stages only; stop before Prompt 13. The existing Next application and ivory/ink/blue design are retained. No deployment, commit, destructive migration or real college content approval is performed.

## Delivered behavior

- Every effective approved Program resolves through one reusable `/academics/[slug]` page: overview, study goals, confirmed structure/duration, subjects/combinations, entry criteria, optional verified affiliation/accreditation, general pathways, supporting facilities, FAQs, related programs and an inquiry preselected in Contact. Unknown facts are omitted or referred to the college. Rights-approved locally available media is supported; no campus/student photo is invented.
- The detail page supplies dynamic canonical/Open Graph/Twitter metadata, a unique typographic 1200×630 PNG and truthful Course/BreadcrumbList data. Provider data requires a separately approved Organization. Draft, archived, future and invalid program URLs and social images return actual 404. Ordinary CMS edits withdraw publication; reapproval and updates render on fresh requests. Mutations invalidate related page paths; database memoization is request-local.
- Admissions now has an editorial introduction, prominent intake status, three main actions, approved program chooser, program eligibility, requirements/checklist, process, post-application/response guidance, optional verified scholarships, privacy/guardian/accessibility advice and keyboard-native FAQs. Unknown status says exactly **Contact admissions to confirm current intake** and links to the working Contact flow.
- The restricted Admissions content desk provides draft/withdraw and Admin confirmation/publication with sources and verification expiry. Open/closed/unconfirmed, scheduled windows and expired settings are handled truthfully. Expiry withholds all setting claims and media. Optimistic versions reject stale/concurrent saves. Private evidence is excluded from public DTOs; existing authentication, origin checks, strict JSON validation, body limits and rate limits apply.
- `/admissions/apply` and `/admissions/track` are functional availability/help destinations with working contact assistance and noindex. The full application and independently verified-channel tracking workflows are explicitly reserved for Prompts 13/14. No partial application, fake tracking, school account, sensitive document collection or payment is exposed. An open CMS content setting cannot enable the retained partial submission API in this phase.

## Actual validation

All **81 automated tests** pass: 26 unit, 25 database/integration and 30 browser tests. The affected program/admissions suites were rerun after the editor readiness fix. Final command results:

| Command                                                                  | Actual result                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`                                                         | Passed route generation and TypeScript; the final production build also type-checked the readiness fix.                                                                                                                                         |
| `pnpm lint`                                                              | Passed with zero warnings, including the final editor fix.                                                                                                                                                                                      |
| `pnpm test`                                                              | 26 passed, 7 files; final run 16.04s.                                                                                                                                                                                                           |
| `pnpm test:integration`                                                  | 25 passed, 6 files; final run 11.69s.                                                                                                                                                                                                           |
| `pnpm test:e2e`                                                          | 12 passed, 1.5m.                                                                                                                                                                                                                                |
| `pnpm test:news`                                                         | 4 passed, 1.4m on the sequential rerun.                                                                                                                                                                                                         |
| `pnpm test:media`                                                        | 5 passed, 1.9m.                                                                                                                                                                                                                                 |
| `pnpm test:contact-programs`                                             | 5 passed, 45.5s after the editor fix.                                                                                                                                                                                                           |
| `pnpm test:program-admissions`                                           | 4 passed, 55.0s, including consent navigation and exact saved structure.                                                                                                                                                                        |
| `pnpm seed`                                                              | Additive indexes passed; existing content preserved and normal admissions remained unapproved.                                                                                                                                                  |
| `pnpm build`                                                             | Passed: compilation 4.3s, TypeScript 6.1s, 18 generated pages in 613ms; public editorial routes remain dynamic.                                                                                                                                 |
| `pnpm --filter @scott/web exec tsx scripts/verify-program-admissions.ts` | 30 standalone production HTTP checks passed, including canonical/schema/PNG dimensions/media, real private 404s, anonymous CMS refusal, noindex availability pages and the exact updated program text. Normal database: zero approved programs. |

The standalone runtime was checked against the normal database on port 3000 and an isolated synthetic database on port 3600. See [production-http.json](evidence/phase-11-12/production-http.json). All synthetic editorial accounts from the four acceptance attempts were disabled; every database and record was preserved. See [fixture-safety.json](evidence/phase-11-12/fixture-safety.json). Local Mailpit delivery is the tested email outcome.

There are 33 screenshot files for this phase: 21 browser acceptance captures, 4 revisited legacy captures and 8 standalone production captures. Full-window and full-page views of Admissions, the synthetic program template, Apply availability and tracking guidance are included. [Screenshot index](evidence/SCREENSHOTS.md) and [actual dimensions/timestamps](evidence/phase-11-12/captures.json) provide the file inventory. Screenshots were completed after the resumed local preview; no public deployment occurred.

The new browser suite uses its own `scott_admissions_e2e_*` database, `.test` editorial identities and code-generated geometric images. All fixture copy identifies itself as synthetic. Its real Contact inquiry is stored once and produces an inbox notification plus acknowledgment in Mailpit. Neither actual college offerings nor external email delivery is claimed. Exact-width captures cover 360, 390, 768, 1024 and 1440 pixels. Automated axe checks target WCAG A/AA tags; they do not establish comprehensive WCAG conformance.

Earlier runs: the initial new browser run was interrupted after the API and page fixture cookie stores were found to be separate; the corrected suite passed. Two older regressions expected the replaced Admissions holding text and the old generic detail CTA casing; they now check the new intake state, Apply destination and actual detail inquiry action. A concurrent regression attempt encountered a News `ECONNRESET`; final regression runs are sequential. Production smoke caught an Admissions link to the future `/privacy` route; it was replaced with the real Contact consent notice and covered by a new browser assertion. Full policy pages remain their later authorized phases. Development News also logged a destination-stream error during navigation, as in prior phases; its root cause is not established. Failed/interrupted attempts are not counted as successful checks.

## Content and production prerequisites

Final preview also exposed an editor startup race: the saved synthetic structure contained both the replacement and original text. Program and Admissions fields now remain disabled until the client handlers are attached; the regression asserts the exact saved structure, rather than a substring. The production availability checker examines rendered main content: Next includes the caller's requested URL in its navigation payload, while the page performs no applicant lookup and renders no sample reference or private status.

No real offering, intake, eligibility, duration, affiliation, accreditation, facility, scholarship, process, document policy, guardian policy or photo rights/consent has been approved. The normal database therefore retains zero approved public programs and unconfirmed intake. Source Admissions and Courses disagree about offerings. Both were inspected in the browser after direct web fetches failed; new desktop/full-page source JPGs and all earlier nine-page evidence are retained. No legacy form was submitted or sensitive records copied.

College confirmations C02–C04/C06/C08/C09/C13/C14/C16 remain prerequisites for public claims and production operation. Local indexing remains disabled. Production needs the approved HTTPS origin, explicit indexing setting, named administrators, monitored SMTP/contact channels and approved privacy/retention policies. Full applications/secure tracking belong to the next authorized phases.

## Exact source/document files changed in this phase

```text
.github/workflows/ci.yml
AGENTS.md
PROJECT_BRIEF.md
README.md
package.json
apps/web/package.json
apps/web/playwright.program-admissions.config.ts
apps/web/scripts/verify-program-admissions.ts
apps/web/src/app/(articles)/academics/[slug]/page.tsx
apps/web/src/app/(editor)/studio/admissions/page.tsx
apps/web/src/app/(site)/admissions/page.tsx
apps/web/src/app/(site)/admissions/apply/page.tsx
apps/web/src/app/(site)/admissions/track/page.tsx
apps/web/src/app/api/editor/admissions/route.ts
apps/web/src/app/api/editor/programs/route.ts
apps/web/src/app/api/editor/programs/[id]/route.ts
apps/web/src/app/api/programs/[slug]/social-image/route.ts
apps/web/src/app/globals.css
apps/web/src/components/sections/admission-availability.tsx
apps/web/src/components/sections/admissions-editor.tsx
apps/web/src/components/sections/program-editor.tsx
apps/web/src/components/sections/studio-tools.tsx
apps/web/src/components/sections/use-editor-ready.ts
apps/web/src/components/sections/verified-faq-fields.tsx
apps/web/src/lib/content/admissions.ts
apps/web/src/lib/content/programs.ts
apps/web/src/lib/content/revalidate-academics.ts
apps/web/src/lib/content/verification.ts
apps/web/src/lib/seo/program-image.tsx
apps/web/src/models/index.ts
apps/web/src/repositories/admissions.ts
apps/web/src/repositories/programs.ts
apps/web/src/services/admissions-editor.ts
apps/web/src/services/submissions.ts
apps/web/tests/e2e/design-home.spec.ts
apps/web/tests/contact-programs-e2e/contact-programs.spec.ts
apps/web/tests/program-admissions-e2e/program-admissions.spec.ts
apps/web/tests/unit/program-admissions.test.ts
apps/web/tests/integration/program-admissions.test.ts
docs/DATA_MODEL.md
docs/DECISIONS.md
docs/EDITORIAL_CONTENT.md
docs/NEEDS_COLLEGE_CONFIRMATION.md
docs/OLD_SITE_AUDIT.md
docs/PHASE_11_12_VALIDATION.md
docs/evidence/SCREENSHOTS.md
```

Evidence files are separately enumerated in `docs/evidence/phase-11-12/captures.json` and `docs/evidence/SCREENSHOTS.md`. Other existing browser suites refresh their earlier synthetic evidence during regression. Generated `.next`, ignored test output, local databases, media fixtures, Mailpit messages and temporary verification helpers are development artifacts, not source changes. No database or fixture record is erased.

## Final handoff checks and next phase

`pnpm format:check` passes. All 46 documented source/document paths and all 170 local evidence links resolve. The 33-image capture inventory records actual dimensions and timestamps. Task-owned preview/database services are stopped; no listeners remain on ports 3000/3100/3200/3300/3500/3600/27018/1025/8025. All database records, files and Mailpit messages are preserved. See [cleanup.json](evidence/phase-11-12/cleanup.json).

Recommended next stage: Prompt 13, the complete multi-step public application form, only after it is authorized. Prompt 14 remains the independently verified-channel tracking workflow. Neither stage was implemented by this handoff. College policy/content approvals remain necessary before any real intake is enabled.
