# Source recheck and concise programs — current maintenance

Completed locally 16 October 2026, Asia/Karachi. Source collection/browser acceptance ran15 October; final build, service restore and media checks ran16 October. This continues the owner's authorized source-content reuse and latest request for short programs without individual detail screens. Same application and retained data; no deployment or intake activation.

## Outcome and source coverage

Nine official pages re-fetched200, with sensible spacing; robots404.46 HTML/inline image URLs re-fetched200 and SHA-256 matched previous originals. Five more CSS background URLs fetched200, visually reviewed and withheld as generic template imagery. Source manifest now51 entries. Community image and Scott branded artwork received scoped reuse from the existing explicit owner consent; approved library now34, held12. Laboratory photo additionally reused on About. Gallery now17/4 albums;29 people,12 public programs,3 private conflicting offers,6 FAQs and3 source settings retained.

Programs use one image-free card across Home/Academics, short summaries, working selected-program inquiries, equal cells and shared tokens. Individual detail screens removed;12 approved legacy URLs redirect308 to filtered listing, unknown/private URLs404. No individual course sitemap entries. Longer editorial fields preserved privately.11 existing summaries shortened; one already concise summary retained. Local-only update has backups, per-record audit and refusal to overwrite subsequent edits/withdrawals. Repeat apply changed0 summaries and created no duplicate gallery photo; final dry-run planned0.

## Actual checks

| Command/check                                                                                                                | Actual outcome                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `pnpm test`                                                                                                                  | 18 files,57 tests passed                                                                                               |
| `pnpm test:integration`                                                                                                      | 15 files,55 tests passed                                                                                               |
| `pnpm typecheck`                                                                                                             | Passed; final script's Mongoose dynamic-field typing corrected using document set/save                                 |
| `pnpm lint`                                                                                                                  | Passed,0 warnings                                                                                                      |
| `pnpm build`                                                                                                                 | Passed; compiled, typecheck,37 static pages generated; [full build output](evidence/source-recheck/build.log) retained |
| `node scripts/check-standalone-image-runtime.mjs`                                                                            | Passed; bundled native runtime converted200×100 PNG to32×16 WebP                                                       |
| `pnpm --filter @scott/web exec playwright test --config playwright.source-recheck.config.ts --project chromium`              | 3 passed,1.1min                                                                                                        |
| Same config, `--project firefox --project webkit`                                                                            | 6 passed,4.6min                                                                                                        |
| `SCOTT_ADMISSIONS_EVIDENCE_DIR=../../docs/evidence/source-recheck/admissions-regression` then `pnpm test:program-admissions` | 4 passed,2.1min; isolated synthetic DB/port3500, real local Mongo/Mailpit outcomes                                     |
| Local maintenance script without `--apply`                                                                                   | Read-only dry-run:12 programs,0 planned summary changes                                                                |
| Current media HTTP checks                                                                                                    | 34 approved responses200 with matching SHA-256;12 held responses404                                                    |

Browser coverage:15 public routes ×5 widths360/390/768/1024/1440 ×3 engines; HTTP status, one H1, loaded images, no course-detail links, no horizontal overflow and automated WCAG2.2AA-tagged axe checks. Additional cases cover12 equally sized image-free cards, reduced program API fields, legacy redirects/private404, search/clear/category filters, inquiry prefill, source images and17-photo lightbox/Escape. Program/admissions suite exercises editor publication/withdrawal, truthful intake states, keyboard chooser, inquiry persistence and local email receipt. Automated axe does not replace human accessibility review.

The isolated admissions run logged a screenshot-related hydration warning about injected transparent caret style; all acceptance assertions passed. No zero-console claim is made. The first final dry-run found the prior day's Mongo process stopped; retained Mongo/Mailpit data services were restarted, then dry-run and preview checks repeated. No seed/reset/destructive migration occurred. A sandbox EPERM on pnpm was resolved by the approved local execution route.

## Evidence

- [Fresh source pages](evidence/source-recheck/pages.json), [source extraction](evidence/source-recheck/source-extraction.json), [image discovery](evidence/source-recheck/image-discovery.json), [46 source byte comparisons](evidence/source-recheck/source-image-http-checks.json), [CSS backgrounds](evidence/source-recheck/css-background-checks.json).
- [Content comparison](evidence/source-recheck/content-comparison.json), [current public data](evidence/source-recheck/public-data.json), [data update](evidence/source-recheck/data-update.json), [final dry-run](evidence/source-recheck/data-plan.json), [media checks](evidence/source-recheck/current-media-http-checks.json), [native runtime](evidence/source-recheck/native-image-runtime.json).
- [Chromium results](evidence/source-recheck/chromium-browser-results.json), [Firefox/WebKit results](evidence/source-recheck/browser-results.json).231 current whole-site/focused PNGs plus21 admissions-regression captures (252 total). [Screenshot hashes/dimensions](evidence/source-recheck/screenshot-index.json).
- Visually reviewed [Academics desktop](evidence/source-recheck/chromium-_academics-1440.png), [About desktop](evidence/source-recheck/chromium-_about-1440.png), [Admissions mobile](evidence/source-recheck/chromium-_admissions-390.png); focused [program cards](evidence/source-recheck/chromium-short-program-cards.png), [branded artwork](evidence/source-recheck/chromium-scott-artwork.png). Dev badge/feedback control or a focused skip link can appear in captures.

Original source HTML, originals and before-data/community snapshots remain ignored in `.local/source-recheck`; the broader original import backup remains in `.local/source-migration`. Environment values/private submissions are excluded from public report. Current process/health inventory is in ignored `.local/owner-preview-services.json`. Preview kept running at localhost3000; Mailpit8025, Mongo27018/SMTP1025 bound to loopback.

## Exact changed implementation files

Paths below are relative to repository root; this is the latest-maintenance list, not all pre-existing untracked repository files.

- `apps/web/src/components/sections/program-card.tsx`
- `apps/web/src/lib/content/program-presentation.ts` (new)
- `apps/web/src/components/ui/primitives.tsx`
- `apps/web/src/app/(articles)/academics/[slug]/page.tsx`
- `apps/web/src/app/(articles)/[section]/[slug]/page.tsx`
- `apps/web/src/repositories/sitemap.ts`
- `apps/web/src/lib/content/revalidate-academics.ts`
- `apps/web/src/repositories/public-site.ts`
- `apps/web/src/components/sections/program-editor.tsx`
- `apps/web/src/app/(editor)/studio/programs/page.tsx`
- `apps/web/src/app/(site)/admissions/page.tsx`
- `apps/web/src/app/(site)/academics/page.tsx`
- `apps/web/src/app/(site)/about/page.tsx`
- `apps/web/src/app/api/programs/route.ts`
- `apps/web/src/repositories/source-media.ts` (new)
- `apps/web/src/app/globals.css`
- `apps/web/scripts/apply-source-recheck.ts` (new)
- `apps/web/tests/integration/seo-release.test.ts`
- `apps/web/tests/integration/source-media.test.ts` (new)
- `apps/web/tests/unit/program-presentation.test.tsx` (new)
- `apps/web/tests/program-admissions-e2e/program-admissions.spec.ts`
- `apps/web/tests/quality-e2e/quality.spec.ts`
- `apps/web/tests/source-migration-e2e/migration.spec.ts`
- `apps/web/playwright.source-recheck.config.ts` (new)
- `apps/web/tests/source-recheck-e2e/recheck.spec.ts` (new)
- `content/source-manifest.json`
- `content/source-recheck-images.json` (new)
- `content/source-recheck-approval.json` (new)
- `docs/SOURCE_WEBSITE_IMPLEMENTATION_REPORT.md`, this validation report, `MEMORY.md`, `MASTER_CHAT_HANDOFF.md`, `CONTINUATION_RULES.md`, `docs/DECISIONS.md`, `README.md`; generated evidence under `docs/evidence/source-recheck/`.

## Remaining limits and next action

Current implementation checks pass locally. Conflicting founding/experience figures, affiliation/awarding-body and selector-only offers remain withheld. Real intake disabled, final legal policies require signoff; hosting/SMTP/antivirus/backup restore and hosted CI/Docker remain separate existing launch gates. Previous Lighthouse scores are historical; this maintenance did not rerun Lighthouse or claim field performance. Owner review of the populated local preview is next; no further numbered phase remains. Deployment/DNS needs separate exact authorization.
