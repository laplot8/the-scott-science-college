# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 24 — TEST SUITE, API RESILIENCE, SECURITY REVIEW, CI/CD & LOCAL OPERATIONS

Treat this as a proper software product with repeatable evidence. Strengthen unit, integration and E2E tests for every page and critical workflow. Check in a `tests/` matrix that covers: Home links, mobile navigation, About factual rules, News search/filter/detail/publish, Gallery filtering/lightbox, Contact form send/persist/email, Programs details, Admissions complete flow + secure status tracking, Faculty public visibility, Careers uploads, Support ticket lifecycle, FAQ search, editorial permission boundaries, errors and 404. Test loading, empty, validation, rate-limited, unauthorized, DB unavailable, SMTP unavailable, file rejected and repeated submissions. Test that private applications cannot be accessed unauthenticated and that HTML injection is rendered safely. Add regression tests for any confirmed bugs.

Introduce reproducible scripts: `dev`, `build`, `start`, `lint`, `typecheck`, `format:check`, `test`, `test:integration`, `test:e2e`, `seed`, `db:check`, `healthcheck`, `audit:links` (adapt as real code requires). Include production-like local smoke testing using `next build` + `next start`, not only hot-reload mode. Test Mongo down/up reconnection behavior and Mailpit output. Configure environment validation and graceful failure; log with request IDs and redact personal information.

GitHub Actions CI on pull requests and main: pinned/secure workflow actions, `pnpm install --frozen-lockfile`, typecheck, lint, format, unit tests, integration tests using Mongo service/container, build, Playwright smoke tests (where runner is configured), dependency/security audit with appropriately triaged results, dependency caching, and test artifacts/screenshot reports when relevant. Fail workflow on genuine errors; never use blanket `continue-on-error`. Add branch protection recommendation and PR template. CD must remain DISABLED for production until server/domain/credentials explicitly provided; create a documented future staging/prod deploy workflow with secrets/env mapping and rollback strategy, no fake production deployment.

Create Docker Compose local services for app (optional), MongoDB and Mailpit; add Dockerfile multi-stage production build if justified, `.dockerignore`, `.gitignore`, sample env, healthchecks, persistent DB volume and backup/restore procedure. Avoid exposing MongoDB publicly. Document install steps on Windows (PowerShell), macOS and Linux, ports, startup, seeding, email inbox, local editor login initialization and troubleshooting. Add 404, global errors, empty API errors, toasts, dialogs, skeletons and generic outage behavior checks across the entire app.

Deliver `docs/TEST_REPORT.md`, `docs/SECURITY_CHECKLIST.md`, `.github/workflows/ci.yml`, deployment-readiness checklist, README and proof of actual executed checks. Explain any gaps honestly. Acceptance: fresh clone can be started locally from docs; CI file is valid and its steps run locally or in CI where possible; no user-facing dead paths; no test claims without output.

---
