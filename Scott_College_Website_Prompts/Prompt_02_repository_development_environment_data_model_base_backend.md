# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 02 — REPOSITORY, DEVELOPMENT ENVIRONMENT, DATA MODEL & BASE BACKEND

Read project rules and approved audit. Scaffold one maintainable Next.js App Router TypeScript web project, with optional `packages/` shared modules only if useful. Do not add unnecessary separate Express services. Set up pnpm lockfile, Node engine constraints, formatting, lint, typecheck, testing configuration, Docker Compose for MongoDB and Mailpit, and copyable `.env.example`. Document separate commands for local host Node development and all-Docker development. No external paid dependency required for the local happy path.

Prefer layout:

- `src/app/(site)/` public pages
- `src/app/(editor)/studio/` secured website-only editorial tools
- `src/app/api/` API route handlers
- `src/components/ui`, `src/components/layout`, `src/components/sections`, `src/components/feedback`
- `src/lib/db`, `src/lib/auth`, `src/lib/validation`, `src/lib/email`, `src/lib/media`, `src/lib/seo`, `src/lib/errors`, `src/lib/logging`
- `src/models`, `src/services`, `src/repositories`, `src/types`, `src/content`
- `tests/unit`, `tests/integration`, `tests/e2e`; `docs/`, `scripts/`

Implement MongoDB connection pooling, correct Mongoose server-only model reuse, environment validation on boot, DB indexes and seed script. Data models: NewsArticle, NewsCategory, Notice (public only), GalleryAlbum, GalleryItem, Program, FacultyProfile, Vacancy, ContactInquiry, SupportTicket, AdmissionApplication, SiteSetting, EditorialUser, AssetRecord. Add publishing states (`draft/review/published/archived` where meaningful), slugs, SEO fields, timestamps and soft-delete or archival only where justified. Protect PII in application/ticket/inquiry collections; avoid caching sensitive APIs; redact logs.

Backend response contract: consistent success and error envelope, standard error codes, request ID, field validation errors; safe error boundaries for DB outages, duplicate submissions and unsupported uploads. Rate limit public mutations with a reasonable local strategy and document its production trade-offs. Add idempotency or reliable deduplication for critical form submissions, pagination and indexes. Seed accurate approved editorial data only; clearly flag sample/dummy data **for development only** and ensure it never appears as real institutional news or achievements.

Implement shared email templates and `Mailpit` SMTP so notifications demonstrably send and can be opened locally. Protect editorial endpoints via secure login with hashed passwords, rate limiting and least-privilege Admin/Editor roles limited to content work. `studio` is NOT a school ERP portal.

ACCEPTANCE: `pnpm install`, `pnpm dev`, `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` work; DB runs locally; a health endpoint confirms app and DB health appropriately; Mailpit captures a test email; no secrets are committed; README includes setup.

---
