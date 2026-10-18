# Prompts 01 and 02 — Completion and Validation

Completed locally on 14 October 2026. The user authorized both phases together. No Prompt 03 implementation, public deployment, remote Git operation, ERP, results lookup, payment integration or AI agent was performed.

## Prompt 01 outcome

Reviewed Home, About, Courses, Faculty, Gallery, Contact, Admission, Career and Results through public source/indexed representations and browser evidence. The audit explicitly distinguishes observed content from factual approval, and records partial loading, stale indexed content, inaccessible robots policy, uncertain canonical host, and legacy responsive limits. No live form was submitted, no private data accessed, and no image file downloaded without permission.

Deliverables:

- `docs/OLD_SITE_AUDIT.md`: page/section/navigation/form/SEO/accessibility inventory and limits.
- `docs/CONTENT_MATRIX.md`: content treatment and complete proposed sitemap.
- `docs/ASSET_REGISTER.md`, `content/source-manifest.json`: 46 unique observed image URLs, available dimensions, deterministic proposed filenames and pending rights/consent.
- `docs/REDIRECTS.md`: host/path mapping proposal, including results retirement pending approval.
- `docs/NEEDS_COLLEGE_CONFIRMATION.md`: explicit factual, media, privacy and production approval blockers.
- `docs/evidence/`: nine page JSON inventories, responsive evidence and a partial legacy screenshot.

Actual audit validation output:

```text
PASS: docs/OLD_SITE_AUDIT.md
PASS: docs/CONTENT_MATRIX.md
PASS: docs/ASSET_REGISTER.md
PASS: docs/REDIRECTS.md
PASS: docs/NEEDS_COLLEGE_CONFIRMATION.md
PASS: eight internal routes plus Home reviewed; 46 unique pending assets; zero unapproved image files.
```

This satisfies the audit's accessible-source review, inventory, proposed sitemap/redirect map and blockers requirements. Pending institutional approval is not presented as verification and blocks public migration of the affected content/assets.

## Prompt 02 outcome

One Next.js App Router/strict TypeScript app lives at `apps/web`, with root pnpm scripts, pinned compatible stable dependencies and lockfile, Tailwind/shadcn-compatible shared UI, formatting/lint/tests, env validation, MongoDB connection pooling and model reuse, all 14 requested data models, supporting session/rate models, indexes and non-destructive seed setup.

Implemented safe JSON response envelopes/request IDs/no-store headers, bounded server validation and bodies, protected personal fields, database-backed rate limits, unique submission idempotency/deduplication, minimal gated admissions, unsupported-upload rejection, SMTP templates and pending-notification retry. The editorial studio has real hashed-password sign-in, opaque expiring sessions, cookie protections, live role/disabled-account checks, actual draft creation, logout and an Admin-only review-count API. Development drafts remain explicitly development-only and unverified. No institutional editorial claims are seeded as published content.

The home, inquiry and studio pages form a working local foundation. Full institutional page design, approved content migration, publishing/media workflows and production deployment belong to later phases. No absent later-phase route is offered as a working navigation link.

## Actual acceptance results

| Command/check                              | Result                                                                                                                                                                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm install --frozen-lockfile --offline` | Exit 0; `Already up to date`; `Done in 835ms using pnpm v11.25.0` after the complete official dependency cache and supply-chain checks.                                                                                                    |
| `pnpm setup:local`                         | Created ignored local env with a random private session secret; existing env preserved on repeat.                                                                                                                                          |
| `pnpm seed`                                | Exit 0; `Indexes created; admissions remains unapproved. No institutional editorial data seeded.`                                                                                                                                          |
| `pnpm dev`                                 | Ready in 1487ms; served the local website at loopback port 3000.                                                                                                                                                                           |
| `pnpm typecheck`                           | Exit 0; route types generated, strict `tsc --noEmit` passed.                                                                                                                                                                               |
| `pnpm lint`                                | Exit 0; ESLint passed with maximum warnings set to zero.                                                                                                                                                                                   |
| `pnpm test`                                | Exit 0; 2 files and 9 tests passed.                                                                                                                                                                                                        |
| `pnpm test:integration`                    | Exit 0; 1 file and 4 tests passed against real MongoDB and Mailpit.                                                                                                                                                                        |
| `pnpm build`                               | Exit 0; final source compiled, TypeScript passed, and all 13 generated static entries completed. Public home/contact prerendered; studio/APIs dynamic.                                                                                     |
| `pnpm email:test`                          | Exit 0; SMTP accepted the local test message, opened and verified in Mailpit. No production delivery claim.                                                                                                                                |
| HTTP verification script                   | Exit 0; real Admin and Editor login, cookie flags, role scope, draft creation, cross-origin rejection, session revocation, anonymous rejection, validation/no-store and unsupported upload passed. Synthetic accounts disabled afterward.  |
| `pnpm test:e2e`                            | Exit 0; 3 tests passed in 19.5s using installed Microsoft Edge. Home/contact/studio each checked at 360, 390, 768, 1024 and 1440 widths; one H1 and no document horizontal overflow. Actual inquiry save and captured notification passed. |
| `pnpm format:check`                        | Exit 0; `All matched files use Prettier code style!` Generated Next declarations and verbatim charter source are excluded appropriately.                                                                                                   |
| Real database outage                       | Stopped only the isolated development MongoDB process; health returned 503 `DATABASE_UNAVAILABLE`, with no connection details exposed. Restart preserved data and restored 200 healthy status.                                             |
| Source/secrets hygiene                     | Local env, database, binaries, package archives and test artifacts are ignored. No real credentials committed. No Git commit, remote or push created.                                                                                      |

Unit coverage includes strict validation/consent/HTML rejection, minimal admissions input, safe issue paths/pagination, password hashing, publication approval safeguards, personal-field exclusion, environment redaction, cross-origin/body bounds, safe database error envelopes and semantic button behavior. Integration coverage includes parallel unique submissions, payload conflict/deduplication, real captured SMTP, atomic rate limiting, gated admissions and stored inquiries surviving an injected SMTP failure. Fault injection is identified as such; successful SMTP was independently tested against the real sink.

Actual final browser output:

```text
ok 1 responsive public foundation has no horizontal overflow (13.8s)
ok 2 the inquiry form saves a real local inquiry and reports delivery (2.4s)
ok 3 editorial APIs reject anonymous access and invalid mutations safely (260ms)
3 passed (19.5s)
```

## Issues resolved during verification

- Slow registry transfers were retried and cached. The official Next archive was verified against its registry SHA-512 before importing it. Package-manager supply-chain checks passed for 589 lockfile entries; no TLS validation or security policy was disabled.
- pnpm 11 request settings were moved from `.npmrc` to supported workspace YAML. Required resolver build permission was explicitly configured, and installation was verified from cache.
- TypeScript 7 and ESLint 10 conflict with current lint plugin support. Verified compatible TypeScript 6.0.3 and ESLint 9.39.5 were selected and documented.
- Strict MongoDB query literals needed a constant type assertion; corrected and type checked.
- Lint identified the inquiry ref callback pattern and anonymous PostCSS export. Replaced the request key with state, named the config, and verified the real form outcome in the browser.
- Generated Next declarations were excluded from formatting; the supplied charter source remains preserved in full.
- Initial restricted service processes could not be reached consistently. Owned services were restarted outside that context, still loopback-only, and actual DB/SMTP/HTTP behavior was verified.

## Evidence and practical limits

Screenshots: [local foundation](evidence/local-home.png), [saved inquiry](evidence/local-contact.png), [Mailpit inbox](evidence/mailpit-inbox.png), [partial legacy page](evidence/legacy-home.png). The local screenshots were visually inspected. These are development foundation views, not completed institutional design mockups.

Docker is absent on this Windows host. `compose.yaml`, a development Dockerfile and separate host/all-Docker setup instructions are supplied, but Compose container execution was not tested here. Local acceptance used MongoDB 8.3.4 and Mailpit 1.31.5 directly. Hosted GitHub Actions was not run; its workflow is provided. Broad WCAG conformance, production SMTP inbox delivery, production deployment/security, complete CMS publication and the full planned sitemap have not been claimed.

Factual approval, image rights/consent, canonical domain, intake/privacy policy, real editorial administrators and production configuration remain college decisions in `NEEDS_COLLEGE_CONFIRMATION.md`. No owner approval was invented. SMTP retry is at least once and may duplicate a notification after a crash; submission uniqueness is independently protected.

The checks used only isolated workspace databases and synthetic `.test` data. Database files and test databases are retained; no destructive migration or database erasure occurred. Owned preview/services are stopped after verification; use README commands to restart them. Stop here and await authorization for Prompt 03.

## Exact changed files

Relative to the workspace. `AGENTS.md`, `PROJECT_BRIEF.md` and `docs/DECISIONS.md` existed after Prompt 00 and were updated; other listed files were created in Prompts 01–02. Framework-generated files are included. Ignored dependency/runtime data is excluded.

```text
.dockerignore
.github/workflows/ci.yml
.gitignore
.node-version
.npmrc
.prettierignore
.prettierrc.json
AGENTS.md
Dockerfile
PROJECT_BRIEF.md
README.md
apps/web/.env.example
apps/web/AGENTS.md
apps/web/components.json
apps/web/eslint.config.mjs
apps/web/next-env.d.ts
apps/web/next.config.ts
apps/web/package.json
apps/web/playwright.config.ts
apps/web/postcss.config.mjs
apps/web/public/media/legacy/.gitkeep
apps/web/scripts/create-editor.ts
apps/web/scripts/environment.ts
apps/web/scripts/retry-email.ts
apps/web/scripts/seed.ts
apps/web/scripts/test-email.ts
apps/web/scripts/verify-http.ts
apps/web/src/app/(editor)/studio/page.tsx
apps/web/src/app/(site)/contact/page.tsx
apps/web/src/app/(site)/page.tsx
apps/web/src/app/api/admissions/route.ts
apps/web/src/app/api/auth/login/route.ts
apps/web/src/app/api/auth/logout/route.ts
apps/web/src/app/api/contact/route.ts
apps/web/src/app/api/editor/content/route.ts
apps/web/src/app/api/editor/review/route.ts
apps/web/src/app/api/health/route.ts
apps/web/src/app/api/support/route.ts
apps/web/src/app/api/uploads/route.ts
apps/web/src/app/error.tsx
apps/web/src/app/globals.css
apps/web/src/app/layout.tsx
apps/web/src/app/loading.tsx
apps/web/src/app/not-found.tsx
apps/web/src/app/robots.ts
apps/web/src/components/sections/inquiry-form.tsx
apps/web/src/components/sections/login-form.tsx
apps/web/src/components/sections/studio-tools.tsx
apps/web/src/components/ui/button.tsx
apps/web/src/instrumentation.ts
apps/web/src/lib/auth/crypto.ts
apps/web/src/lib/auth/session.ts
apps/web/src/lib/db/connection.ts
apps/web/src/lib/email/index.ts
apps/web/src/lib/env.ts
apps/web/src/lib/errors/index.ts
apps/web/src/lib/http.ts
apps/web/src/lib/logging/index.ts
apps/web/src/lib/media/index.ts
apps/web/src/lib/rate-limit.ts
apps/web/src/lib/seo/index.ts
apps/web/src/lib/utils.ts
apps/web/src/lib/validation/index.ts
apps/web/src/models/index.ts
apps/web/src/repositories/editorial.ts
apps/web/src/services/submissions.ts
apps/web/src/types/api.ts
apps/web/tests/e2e/foundation.spec.ts
apps/web/tests/integration/backend.test.ts
apps/web/tests/server-only.ts
apps/web/tests/setup.ts
apps/web/tests/unit/button.test.tsx
apps/web/tests/unit/security.test.ts
apps/web/tsconfig.json
apps/web/vitest.config.ts
compose.yaml
content/source-manifest.json
docs/ASSET_REGISTER.md
docs/CONTENT_MATRIX.md
docs/DATA_MODEL.md
docs/DECISIONS.md
docs/NEEDS_COLLEGE_CONFIRMATION.md
docs/OLD_SITE_AUDIT.md
docs/PHASE_01_02_VALIDATION.md
docs/REDIRECTS.md
docs/evidence/aboutus.json
docs/evidence/admission.json
docs/evidence/career.json
docs/evidence/contactus.json
docs/evidence/courses.json
docs/evidence/faculties.json
docs/evidence/gallery.json
docs/evidence/home.json
docs/evidence/legacy-home.png
docs/evidence/legacy-responsive.json
docs/evidence/local-contact.png
docs/evidence/local-home.png
docs/evidence/mailpit-inbox.png
docs/evidence/result.json
package.json
pnpm-lock.yaml
pnpm-workspace.yaml
scripts/pin-dependencies.mjs
scripts/setup-local.mjs
scripts/validate-audit.mjs
scripts/write-audit.mjs
```
