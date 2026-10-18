# Faculty page review — 15 October 2026

The owner reported empty image boxes and incorrect-looking data on `/faculty`. This maintenance changes the existing app. The source reuse and identifiable-photo/name consent were already authorized.

## Findings and fixes

- Text-only entries stretched to the height of adjacent portrait cards: some were about 648px tall. They now render in a separate compact text grid, without an empty image region. Portrait cards keep their natural height.
- The source supplies 14 genuine portraits for 29 people. The remaining 15 source entries use a shared generic avatar. Those entries retain their names and available details without presenting the avatar as a portrait.
- Portrait frames now use the source dimensions, preserving the complete photograph instead of a forced 4:5 crop. Alt text follows the displayed person's name.
- Leadership now sorts by board, administration and coordination before staff and before pagination. The six imported leaders appear together on the default first page.
- Known source capitalization errors are corrected for display: Akasha Bashir, BS Math, BS Zoology, MSc Zoology, MSc Mathematics and Director of IT. Original database and source values are retained.
- Generic fallback labels such as “Faculty member” and “Faculty” no longer fill cards where the source supplies no role. Actual roles, including Vice Principal and Clerk, remain visible. Unknown roles do not become structured-data job titles.
- Filter labels describe the actual teams. The ungrouped section includes faculty and staff. The profile count and page metadata no longer imply independently certified credentials.
- Browser testing found a real filter reset defect: Next navigation retained an uncontrolled search input after “Clear filters”, so a later team search silently reused the previous name. The form now remounts when URL filter values change. The browser regression asserts the search field is actually empty after clearing.

## Source comparison

Fresh read-only HTTP 200 snapshots of the official [faculty](https://scott.edu.pk/index/faculties) and [About](https://scott.edu.pk/index/aboutus) pages were retrieved on 15 October 2026. All 23 faculty/staff and six leadership names, supplied role/qualification strings and portrait references match the retained import catalogue. No credentials were independently certified and no missing qualifications or photos were invented.

[Faculty source extraction](evidence/faculty-review/faculties-source.json), [leadership source extraction](evidence/faculty-review/aboutus-source.json) and [29-person comparison](evidence/faculty-review/source-comparison.json) include snapshot hashes. Raw HTML remains in ignored `.local/faculty-review`; staff email addresses are excluded from the extraction.

## Validation

- `pnpm test` — 17 files, 53 tests passed.
- `pnpm test:integration` — 14 files, 54 tests passed, including a new isolated-database regression proving leadership is sorted before pagination.
- `pnpm typecheck` and `pnpm lint` — passed, including the final filter-reset and browser-test changes.
- `pnpm --filter @scott/web exec playwright test --config playwright.faculty-review.config.ts` — nine cases passed in Edge/Chromium, Firefox and WebKit; zero failed, skipped or flaky cases in the final run. All four result pages were checked at360/390/768/1024/1440px:60 full-page screenshots, no horizontal overflow, correct source-image mappings and aspect ratios, loaded images, compact text-card geometry and no WCAG A/AA violations on those pages. Search, team filters, clearing, empty results, next/previous and Home/About portraits passed.
- `pnpm build` — passed, including TypeScript and37 static page generations; `/faculty` remains server-rendered.
- `node scripts/check-standalone-image-runtime.mjs` — passed: native runtime transformed200×100 PNG to32×16 WebP on Windows.
- `pnpm exec prettier --check` with the ten implementation/test paths above and this report — passed.
- `pnpm dev` — restarted the preview at port3000 after the successful build; retained MongoDB, Mailpit and media stay in place.

[Final browser results](evidence/faculty-review/browser-results.json) · [Desktop faculty and compact entries](evidence/faculty-review/chromium-page-2-1440.png) · [Mobile faculty](evidence/faculty-review/chromium-page-3-390.png) · [Restored preview checks](evidence/faculty-review/preview-health.json).

The first browser run caught the filter reset bug. A subsequent run corrected two test expectations against the actual source roster: Administration contains Vice Principal and Clerk, and only Haifa Dar matches “BS Math”. The focused corrected filter test passed before the final full rerun. Interrupted reports are retained separately; they are not counted as passing final runs.

## Exact implementation files

- `apps/web/src/lib/content/faculty-presentation.ts`
- `apps/web/src/repositories/directory.ts`
- `apps/web/src/components/sections/leadership-profile.tsx`
- `apps/web/src/components/sections/public-directory.tsx`
- `apps/web/src/app/globals.css`
- `apps/web/src/app/(site)/faculty/page.tsx`
- `apps/web/tests/unit/faculty-presentation.test.tsx`
- `apps/web/tests/integration/directory.test.ts`
- `apps/web/playwright.faculty-review.config.ts`
- `apps/web/tests/faculty-review-e2e/faculty.spec.ts`

Documentation: this report, `MEMORY.md`, `docs/DECISIONS.md` and the faculty follow-up section of `docs/SOURCE_WEBSITE_IMPLEMENTATION_REPORT.md`. Dated evidence is under `docs/evidence/faculty-review`.

No ordinary content database writes, data deletion, dependency upgrade, source-site form submission or deployment are part of this fix. Integration fixtures use isolated local test databases. The owner preview and retained media/database services remain the intended final state.
