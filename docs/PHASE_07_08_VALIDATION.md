# Prompts 07 and 08 — article and Gallery delivery

Implemented locally on 15 October 2026 in the existing Next application. The latest user message supplied these two prompts in the continuing workflow; scope stops before Prompt 09. Supplied requirements do not approve source facts, photo rights or identifiable-person consent. The delegated ivory/ink/blue design continues.

## Delivered behavior

The reusable article template displays effective approved title/type/category, release date, optional approved author, actual content edit date, permitted lead/embedded images and credit, semantic rich blocks, real share/copy/manual fallbacks, related approved stories, breadcrumbs and back links. Strict allowlisted blocks/URLs prevent unsafe HTML/embeds; React escapes text. Local video supports native controls, responsive ratios and approved captions for audio. Authenticated saved-draft previews are noindex and omit public article schema/sharing. Metadata includes canonical, OpenGraph/Twitter, a unique title-based 1200×630 PNG, valid NewsArticle and BreadcrumbList. Unknown publisher facts are omitted. Private/future/expired/missing detail and social-image URLs return actual HTTP 404.

Gallery has real URL category/album filters, bounded pagination, aspect-aware columns, responsive sizes/blur, lazy loading and image error/retry. The native lightbox supports next/previous, arrow keys, Escape, focus containment/return and touch swipe. Only effective approved album/photo records with descriptive titles, verified captions/source references and usable permitted local images appear; exact files are deduplicated by SHA-256. The secured Gallery desk supports versioned drafts/review, Admin approval, scheduling and reversible archival. Ordinary edits clear approval. A private album hides independently approved photos.

Media files are outside public/ at apps/web/.local/media. The delivery route checks rights/approver, applicable consent, required credit, safe path/filename, supported signature, size, dimensions/alt and exact SHA-256. Missing/changed/unapproved media is withheld. Video byte ranges and safe MIME/nosniff/no-store headers are supplied. Uploads remain disabled. No real legacy/student photograph, generic stock person or institutional claim was imported or approved.

## Actual validation

Only successful completed runs are reported as passing below.

| Command/check                                                         | Result                                                                                                 |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `pnpm typecheck`                                                      | Passed after typing the Playwright JSON response helper; Next route generation and TypeScript succeed. |
| `pnpm lint`                                                           | Passed with zero warnings, including the final test-output ignore configuration.                       |
| `pnpm test`                                                           | 19 tests / 5 files passed; final run 35.74s.                                                           |
| `pnpm test:integration`                                               | 16 tests / 4 files passed; final run 25.19s.                                                           |
| `pnpm test:media`                                                     | Five scenarios passed in the final visual-fix run, 1.4m.                                               |
| `pnpm test:news`                                                      | Four scenarios passed in 50.3s after trace isolation.                                                  |
| `pnpm seed`                                                           | Additive indexes created; existing data retained and admissions remains unapproved.                    |
| `pnpm test:e2e`                                                       | All 12 shared/Home/backend browser regressions passed in 55.9s.                                        |
| `pnpm build`                                                          | Passed: production compile (11.6s), TypeScript, static generation and standalone output.               |
| `pnpm --filter @scott/web exec tsx scripts/verify-article-gallery.ts` | All 26 standalone production HTTP checks passed; approved public photos: 0.                            |
| `pnpm format:check`                                                   | Passed; all matched files use Prettier style. Verified 68 inventory paths and 110 screenshot links.    |

New browser coverage includes draft/social-image 404, unauthenticated preview rejection, authenticated preview, actual Admin publication, malicious script text remaining inert, safe links, canonical/schema/PNG, related stories, direct refresh, future/expired/invalid slugs, native-share/clipboard/manual fallback, private file delivery, byte ranges, malformed filters, all visible fixture images loading, filtering, pagination/back, keyboard/swipe lightbox, focus return, real Gallery editor publication/archival and failed optimized-image recovery through the approved direct route. New empty/populated/article/editor axe scans use WCAG 2/2.1/2.2 A/AA tags; tested results are not exhaustive certification. Pages are captured at 360, 390, 768, 1024 and 1440px, with no horizontal overflow.

Tests exposed a creation replace/refresh race (creation now navigates without refreshing the old page), a missing social-image URL (replaced with an explicit approval-gated PNG endpoint), streamed detail 200s (detail routes moved outside collection loading), missing list markers and default dialog positioning (corrected after screenshot review). An early typecheck identified an untyped test JSON result. Cold development routes exceeded an older five-second assertion window; assertions now allow up to 30 seconds. Running older browser suites together also collided in their shared trace folder: News and media now have separate ignored .local/playwright output folders. Final suites run sequentially. No failed run is counted as a pass.

## Evidence and content boundary

For production verification, the owned development server was stopped, .next/static and public assets were copied into the generated standalone workspace, and the built server was launched with `HOSTNAME=127.0.0.1`, `PORT=3000` and `node --env-file=apps/web/.env.local apps/web/.next/standalone/apps/web/server.js`. Native captures use a 1280×720 CSS viewport; captures.json records all 24 actual image dimensions. A separate read confirmed the working public article count is 0. After verification, the owned production server, MongoDB and Mailpit were stopped. Listener checks confirmed no temporary listeners on 3000, 3100, 3200, 27018, 1025 or 8025. Databases, approved-test metadata and fixture files were retained.

The older News regression logged a non-fatal destination-stream error during rapid navigation; all four scenarios passed. A canceled development response is the inferred cause. No corresponding server error occurred during the final standalone HTTP checks. Anonymous preview can return a streamed HTTP 200 containing only noindex/sign-in redirect markup; the production check verifies that exact redirect and absence of article body/schema. Public unavailable detail pages independently return actual HTTP 404. A first HTTP assertion incorrectly assumed a non-streamed 307 preview response and contiguous headline text across a line break; those test expectations were corrected against the actual HTML and installed Next documentation.

[Screenshot index](evidence/SCREENSHOTS.md) links exact-width full-page captures, private-preview/share/editor states and final native production full-window/full-page evidence. Bitmap dimensions and capture times are recorded in phase-07-08/captures.json. The nine legacy reference pages already have retained desktop and full-page screenshots; the source Gallery was successfully fetched again this phase.

All populated article/Gallery screenshots use explicitly synthetic text and code-generated geometric PNGs in unique scott_media_e2e databases. They are test demonstrations, not official college stories/photos or verified event labels. Tests preserve data/files and disable their fixture accounts. The actual working database has no approved real college photographs or article content; its Gallery remains a truthful empty state. Real video playback with owner-approved media has not been established by PNG fixtures. No hosted CI, deployment, remote Git operation or Prompt 09 work was performed.

## Exact source/config/document inventory

Paths are relative to C:/Users/IT/Desktop/Scott College. next-env.d.ts is regenerated by Next and is not an authored change. Evidence files are separately enumerated in captures.json.

```text
.github/workflows/ci.yml
.dockerignore
AGENTS.md
PROJECT_BRIEF.md
README.md
package.json
apps/web/package.json
apps/web/eslint.config.mjs
apps/web/playwright.media.config.ts
apps/web/playwright.news.config.ts
apps/web/scripts/verify-article-gallery.ts
apps/web/src/app/globals.css
apps/web/src/app/(site)/gallery/page.tsx
apps/web/src/app/(articles)/news/[slug]/page.tsx
apps/web/src/app/(articles)/gallery/[slug]/page.tsx
apps/web/src/app/(articles)/[section]/[slug]/page.tsx
apps/web/src/app/(editor)/studio/news/[id]/preview/page.tsx
apps/web/src/app/(editor)/studio/gallery/page.tsx
apps/web/src/app/(editor)/studio/gallery/new/page.tsx
apps/web/src/app/(editor)/studio/gallery/[id]/page.tsx
apps/web/src/app/api/news/[slug]/social-image/route.ts
apps/web/src/app/api/media/[id]/route.ts
apps/web/src/app/api/gallery/route.ts
apps/web/src/app/api/editor/news/route.ts
apps/web/src/app/api/editor/news/[id]/route.ts
apps/web/src/app/api/editor/gallery/albums/route.ts
apps/web/src/app/api/editor/gallery/albums/[id]/route.ts
apps/web/src/app/api/editor/gallery/albums/[id]/photos/route.ts
apps/web/src/app/api/editor/gallery/photos/[id]/route.ts
apps/web/src/components/ui/primitives.tsx
apps/web/src/components/ui/interactive.tsx
apps/web/src/components/sections/news-article.tsx
apps/web/src/components/sections/rich-content.tsx
apps/web/src/components/sections/rich-content-editor.tsx
apps/web/src/components/sections/article-share.tsx
apps/web/src/components/sections/video-wrapper.tsx
apps/web/src/components/sections/gallery-grid.tsx
apps/web/src/components/sections/gallery-editor.tsx
apps/web/src/components/sections/news-editor.tsx
apps/web/src/components/sections/studio-tools.tsx
apps/web/src/lib/content/rich-content.ts
apps/web/src/lib/content/gallery.ts
apps/web/src/lib/content/news.ts
apps/web/src/lib/content/contracts.ts
apps/web/src/lib/seo/article-image.tsx
apps/web/src/lib/http.ts
apps/web/src/models/index.ts
apps/web/src/repositories/media.ts
apps/web/src/repositories/gallery.ts
apps/web/src/repositories/rich-content.ts
apps/web/src/repositories/news.ts
apps/web/src/repositories/news-editor.ts
apps/web/src/repositories/public-site.ts
apps/web/src/repositories/sitemap.ts
apps/web/src/services/gallery-editor.ts
apps/web/src/services/news-editor.ts
apps/web/tests/fixtures/media.ts
apps/web/tests/unit/article-gallery-contracts.test.ts
apps/web/tests/integration/article-gallery.test.ts
apps/web/tests/integration/public-content.test.ts
apps/web/tests/media-e2e/article-gallery.spec.ts
docs/ASSET_REGISTER.md
docs/OLD_SITE_AUDIT.md
docs/DATA_MODEL.md
docs/DECISIONS.md
docs/EDITORIAL_CONTENT.md
docs/PHASE_07_08_VALIDATION.md
docs/evidence/SCREENSHOTS.md
```

The previous (site)/news/[slug] and (site)/[section]/[slug] page files moved to (articles); no duplicate route remains. The shared detail move preserves other sections' existing behavior while fixing HTTP status. Dependency versions and lockfile are unchanged; only package scripts were added.

## Remaining prerequisites and next phase

College-supplied authorized originals, meaningful descriptions, verified album/event dates when known, attribution, source evidence and applicable identifiable-person consent are required before real Gallery publication. Canonical domain, official institutional facts and editorial identities remain subject to the existing college approval process. Additive indexes use the existing seed/index setup; existing production duplicates would require owner review rather than deletion. Media storage is local and must be provisioned/backed up outside public/ for eventual hosting.

Prompt 09 is the next sequential phase and has not been started. No further feature work is inferred from this delivery.
