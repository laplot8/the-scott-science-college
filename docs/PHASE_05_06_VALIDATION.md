# Prompts 05 and 06 — validation and delivery

Completed locally, 14–15 October 2026. The user authorized both attached prompts. The same Next application and delegated ivory/ink/blue design continue. Stop before Prompt 07. Supplied documents are requirements, not college approval of legacy facts or photography.

## Delivered behavior

About has a responsive narrative hero, working section links, story, mission/vision, conditional approved values/facilities, curated leadership groups, verified credentials/appointment years, conditional student commitment and Academics/Faculty/Contact calls. Strict approved setting/profile repositories withhold unverified facts and private evidence. Missing photography uses an identified illustration or portrait fallback. AboutPage schema is accurate; Organization fields require separate approval.

News has weighted indexed keyword search, six news types, approved custom-category filters, featured stories, pinned notice articles, pagination and server-rendered article pages. GET controls/links preserve search/filter/page/limit across refresh/back. Public reads exclude drafts, reviews, archives, unapproved/development content, future releases and expired articles. Cards/detail use approved covers only. No fake college story or photo is seeded.

The secured News desk supports creation/editing, review, explicit Admin approval, Pakistan-time scheduling, expiry, featured/pinned flags and reversible archive/restore. Source references stay internal. Mutations authenticate the live account, check origin, bound/rate-limit requests, strictly validate input and reject conflicting versions. Ordinary edits withdraw published content until reapproval. HTML is escaped. Publication appears on fresh public requests without code edits.

The dynamic sitemap includes implemented public routes and approved effective content after canonical HTTPS origin approval. It stays empty locally while the domain is unconfirmed. Local robots/noindex remain in force; no indexing/deployment is authorized.

## Actual validation

| Command/check                                                      | Final result                                                                                                                         |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm seed`                                                        | Passed; additive indexes created, no institutional editorial data seeded.                                                            |
| `pnpm typecheck`                                                   | Passed after the final sitemap addition.                                                                                             |
| `pnpm lint`                                                        | Passed, zero warnings; generated test output excluded.                                                                               |
| `pnpm test`                                                        | 17 passed across 4 files.                                                                                                            |
| `pnpm test:integration`                                            | 12 passed across 3 files, using real MongoDB/Mailpit and isolated databases.                                                         |
| `pnpm test:e2e`                                                    | 12 existing browser regressions passed, 35.3 seconds.                                                                                |
| `pnpm test:news`                                                   | 4 isolated browser scenarios passed in the final run, 47.9 seconds.                                                                  |
| `pnpm build`                                                       | Passed; compiled, TypeScript, static generation and standalone output; includes dynamic sitemap.                                     |
| `pnpm --filter @scott/web exec tsx scripts/verify-public-pages.ts` | 23 production HTTP checks passed; schema, sitemap/domain gate, public DTOs and protected endpoints. Working public article count: 0. |
| `pnpm format:check`                                                | Passed: all matched files use Prettier code style; source inventory and screenshot links also verified.                              |

The four isolated browser scenarios exercise actual sign-in and editor UI, failed save with retained text and successful retry, draft/review privacy, approval, future scheduling, archival, custom-category creation, indexed API search and native GET search, type/category filters, pagination, reload/back, role/origin rejection, article and leadership layouts and keyboard focus. All five widths (360, 390, 768, 1024, 1440) have no horizontal overflow. Six axe scans on empty/approved About, empty/populated News, article and editor found zero violations for WCAG 2 A/AA, 2.1 AA and 2.2 AA tags. This is tested coverage, not exhaustive certification.

Tests found and fixed the lost draft-save confirmation during creation navigation. Captures initially caught streamed loading skeletons; they now wait for H1. Preserving the caret prevents screenshot-induced hydration warnings, and final browser tests assert no hydration errors. Separate generated Next output needed lint/formatter ignores. The final development browser run logged a destination-stream error during rapid navigation; all page/workflow assertions passed. A canceled streamed response is the inferred explanation. The subsequent standalone production HTTP checks passed without that error.

## Evidence and data boundary

[SCREENSHOTS.md](evidence/SCREENSHOTS.md) links full-window/full-page production previews and all responsive captures. The available browser surface changed during verification; captures.json records actual bitmap sizes. Final native production captures use the available 920×612 viewport, not a claimed 1440px surface. Exact 360/390/768/1024/1440 screenshots come from automated browser tests.

Populated About/News/article/editor images use explicitly synthetic text in unique `scott_news_e2e_*` databases on port 3100. None represents an official announcement or approved college fact. The working database contains zero published articles. Tests preserve their databases and disable fixture accounts. No DB was dropped. Existing desktop/full-page captures for all nine legacy reference pages remain in the index.

## Exact changed source/config/document files

Paths below are relative to `C:/Users/IT/Desktop/Scott College`.

```text
.gitignore
.prettierignore
AGENTS.md
PROJECT_BRIEF.md
README.md
package.json
apps/web/package.json
apps/web/next.config.ts
apps/web/eslint.config.mjs
apps/web/tsconfig.json
apps/web/playwright.news.config.ts
apps/web/scripts/verify-public-pages.ts
apps/web/src/models/index.ts
apps/web/src/lib/content/contracts.ts
apps/web/src/lib/content/about.ts
apps/web/src/lib/content/news.ts
apps/web/src/repositories/editorial.ts
apps/web/src/repositories/public-site.ts
apps/web/src/repositories/about.ts
apps/web/src/repositories/news.ts
apps/web/src/repositories/news-editor.ts
apps/web/src/repositories/sitemap.ts
apps/web/src/services/news-editor.ts
apps/web/src/components/ui/primitives.tsx
apps/web/src/components/sections/studio-tools.tsx
apps/web/src/components/sections/leadership-profile.tsx
apps/web/src/components/sections/news-story.tsx
apps/web/src/components/sections/news-editor.tsx
apps/web/src/app/globals.css
apps/web/src/app/sitemap.ts
apps/web/src/app/(site)/about/page.tsx
apps/web/src/app/(site)/news/page.tsx
apps/web/src/app/(site)/news/loading.tsx
apps/web/src/app/(site)/news/[slug]/page.tsx
apps/web/src/app/(editor)/studio/news/page.tsx
apps/web/src/app/(editor)/studio/news/new/page.tsx
apps/web/src/app/(editor)/studio/news/[id]/page.tsx
apps/web/src/app/api/news/route.ts
apps/web/src/app/api/editor/news/route.ts
apps/web/src/app/api/editor/news/[id]/route.ts
apps/web/src/app/api/editor/news/categories/route.ts
apps/web/tests/unit/news-contracts.test.ts
apps/web/tests/integration/news-about.test.ts
apps/web/tests/news-e2e/news-about.spec.ts
docs/DECISIONS.md
docs/DATA_MODEL.md
docs/EDITORIAL_CONTENT.md
docs/PHASE_05_06_VALIDATION.md
docs/evidence/SCREENSHOTS.md
docs/evidence/phase-05-06/captures.json
docs/evidence/phase-05-06/production-http.json
```

New images are enumerated exactly in captures.json (37 files, including one intermediate studio capture retained as history). Existing phase-03-04 screenshots were refreshed by their regression suite; their paths are unchanged. next-env.d.ts is generated/ignored. No dependency was added/upgraded and the lockfile did not change.

## Remaining approval and delivery limits

Real history/founding year, location spelling, mission/vision/values, facilities, leadership names/roles/credentials, campus/student images, current news and canonical domain await college confirmation. Existing C01–C16 confirmation items still apply. There is no fabricated experience counter, achievement, quote, affiliation, personal contact field or stock campus photo. Approved media must be imported and recorded before cover selection.

About's Mongo content contracts are ready; an About editing screen is outside this phase. Custom categories can be added with approval; renaming/archiving categories is separate from NewsArticle CRUD. Public date/archive filters are optional and were omitted. Article text is plain text; uploads remain disabled until the media phase. Next's streamed detail not-found responses can use HTTP 200 after loading begins, but the actual noindex not-found view contains no article/draft data; unknown top-level paths return 404. Sitemap collection limits are documented in EDITORIAL_CONTENT.md.

No hosting registration, remote Git operation, external publication or deployment occurred. Agent-owned local services are stopped after verification, preserving database files and evidence. Prompt 07 requires user authorization.
