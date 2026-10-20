# The Scott Science College

Public institutional website and secured website editorial studio, built with Next.js. This repository contains the existing website application, backend routes, tests and safe configuration.

**This repository is maintained for private development, local demonstration and evaluation. Production deployment is not currently authorized.**

The public site includes Home, About, Academics, Admissions guidance, News, Gallery, Faculty, Careers, FAQ, Contact and website support. `/studio` provides authenticated website content management. `/portal` remains an informational development-status page. The separate local ERP lives in `apps/erp`, with independent identity and data; its later academic/financial modules remain unimplemented. Real intake and institutional/legal approvals retain their existing gates.

20 October 2026: owner-authorized ERP01–02 are complete locally. Read [ERP reports and architecture](docs/erp/README.md) and [local setup](apps/erp/README.md). Existing website commands and functionality are preserved. ERP runs separately at `https://127.0.0.2:3443` with a local self-signed certificate and mandatory privileged MFA. No deployment, real import or external messaging is authorized.

Subsequent authorized03–04 are also complete locally: governed synthetic registry/enrollment, guardian consent/import preview and verified versioned timetables/replacement availability. [Phase03 report](docs/erp/prompt-03-validation.md) and [Phase04 report](docs/erp/prompt-04-validation.md) record actual tests, exact files and limitations.05 onward remains planned; no production or institutional policy approval follows.

## Stack and prerequisites

Versions come from the current manifests and lockfile:

- Node.js 24 LTS: `>=24.18.0 <25`.
- pnpm 11.25.0 (`>=11 <12`); use the pinned lockfile.
- Next.js 16.4.0 App Router, React 19.3.0, TypeScript 6.0.3.
- Tailwind CSS 4.3.3, Radix primitives, Lucide and the shared institutional design system.
- MongoDB/Mongoose 9.11.2, React Hook Form/Zod, SMTP through local Mailpit.
- Vitest/React Testing Library, Playwright, ESLint and Prettier.

MongoDB and Mailpit must run locally. Compose uses MongoDB 8.0 and Mailpit 1.31.5. The retained Windows demo has MongoDB 8.3.4. Next.js provides both pages and backend Route Handlers; no separate Express server is needed.

## Install and configure

```sh
pnpm install --frozen-lockfile
pnpm setup:local
```

`pnpm setup:local` creates ignored `apps/web/.env.local` from `apps/web/.env.example`, generates a random signing secret and preserves an existing configuration. Alternatively copy the example manually and populate `SESSION_SECRET` privately. Never paste credentials into source, issues or command arguments.

The safe template uses `mongodb://127.0.0.1:27018/scott_local`, SMTP `127.0.0.1:1025` and `APP_URL=http://localhost:3000`. Leave indexing disabled. Mailpit captures local messages; it does not deliver to the college inbox. No production credentials are needed for local development.

Start temporary local services with Docker:

```sh
docker compose up -d mongo mailpit
```

Or use existing native services. On this Windows demo, in separate terminals:

```powershell
& 'C:/Program Files/MongoDB/Server/8.3/bin/mongod.exe' --dbpath "$PWD/.local/mongo-data" --bind_ip 127.0.0.1 --port 27018
& './.local/bin/mailpit.exe' --smtp 127.0.0.1:1025 --listen 127.0.0.1:8025 --database "$PWD/.local/mailpit.db"
```

Create the private data directory first on a new machine. Preserve existing data; do not use `docker compose down -v`, database resets or historical content importers to resume this project.

## Run locally

For a new empty development database only:

```sh
pnpm seed
```

The safe seed initializes indexes and unapproved/disabled settings; it does not supply college claims, accounts or submissions. Existing installations keep their retained database.

```sh
node scripts/check-public-assets.mjs --restore
pnpm db:check
pnpm dev
```

Open [the website](http://127.0.0.1:3000), [Studio](http://127.0.0.1:3000/studio), [health check](http://127.0.0.1:3000/api/health) or [Mailpit](http://127.0.0.1:8025). The public-media command restores only hash-verified approved files into ignored runtime storage and never changes editorial approval. A populated demonstration requires a separately controlled database restoration; no dump or confidential records are stored here.

There is no default CMS password. `pnpm editor:create` requests the account details and reads a password of at least 14 characters through the process environment. Use a private terminal prompt and clear the variable afterward:

```powershell
$taskSecurePassword = Read-Host 'New editorial password' -AsSecureString
$env:EDITOR_PASSWORD = [System.Net.NetworkCredential]::new('', $taskSecurePassword).Password
try { pnpm editor:create } finally { Remove-Item Env:EDITOR_PASSWORD }
```

Roles are WebsiteAdmin/WebsiteEditor. Confidential inquiry, recruitment and support capabilities remain separate from ordinary editorial roles. Existing accounts are not overwritten by the creation command.

## Validation

Run from the repository root:

| Command                                | Purpose                                                        |
| -------------------------------------- | -------------------------------------------------------------- |
| `pnpm typecheck`                       | Generate route types and check strict TypeScript               |
| `pnpm lint`                            | ESLint with zero warnings                                      |
| `pnpm format:check`                    | Prettier                                                       |
| `pnpm test`                            | Unit and component contracts                                   |
| `pnpm test:integration`                | Isolated MongoDB integration contracts                         |
| `pnpm test:e2e`                        | Foundation browser flows                                       |
| `pnpm test:contact-programs`           | Contact and program workflows                                  |
| `pnpm test:program-admissions`         | Program and admissions restrictions                            |
| `pnpm test:engineering`                | Cross-browser navigation/editor regressions                    |
| `pnpm test:shared-review`              | Shared component acceptance                                    |
| `pnpm test:quality`                    | Production route/SEO/accessibility checks                      |
| `pnpm test:repository`                 | 404 recovery across browsers against the running local preview |
| `pnpm build`                           | Production build verification only                             |
| `pnpm check:ci`                        | Local workflow policy checks                                   |
| `node scripts/check-public-assets.mjs` | Approved-media hashes/allowlist                                |
| `node scripts/audit-repository.mjs`    | Source file and sensitive-path audit                           |

Install browser runtimes with `pnpm --filter @scott/web exec playwright install --with-deps chromium firefox webkit` where supported. Windows Chromium tests use installed Edge. MongoDB/Mailpit are needed for service-backed suites; tests use separate synthetic databases. Run suites sequentially where they share test ports/build output. See [CI operations](docs/CI_OPERATIONS.md).

To build without disrupting the owner's development output, use the supported isolated directory:

```powershell
$env:SCOTT_BUILD_DIR = '.next-engineering'
pnpm build
Remove-Item Env:SCOTT_BUILD_DIR
```

A build is verification, not deployment. Local evidence and browser captures remain in ignored `docs/evidence/`; historical reports accurately describe their original runs.

## Project structure

```text
apps/web/src/app/          App Router pages, layouts, errors and backend routes
apps/web/src/components/  Shared UI and feature sections
apps/web/src/models/      Website/editorial MongoDB models
apps/web/src/repositories/ Approved public reads and database queries
apps/web/src/services/    Server business logic and confidential boundaries
apps/web/src/lib/         Validation, auth, configuration and utilities
apps/web/tests/           Unit, integration and browser suites
apps/web/scripts/         Local service, account and isolated test helpers
content/                  Source provenance and approved public-media bundle
docs/                     Architecture, decisions, operations and validation
scripts/                  Repository-level checks and local tooling
.github/                  Validation-only CI and contribution templates
```

The existing `apps/web` workspace is retained. No structural migration or ERP scaffolding is part of this repository setup.

## Git workflow and security

`main` holds the reviewed demonstration baseline; `develop` integrates ongoing work. Use short-lived `feature/`, `fix/`, `refactor/`, `docs/`, `test/`, `release/` or `hotfix/` branches and Conventional Commits. Prefer reviewed pull requests and successful CI. The two requested personal private repositories start with the same baseline; review subsequent changes in each repository without force pushes. See [Contributing](CONTRIBUTING.md) and [repository maintenance](docs/REPOSITORY_MAINTENANCE.md).

Never commit actual environment files, credentials, private keys/certificates, databases/backups, uploaded documents, operator sessions, inquiry exports, logs or raw audit archives. `.gitignore` excludes runtime/generated data and local chat handoffs. Scan proposed files and Git history for secrets before pushing. Only explicitly approved public media is packaged; live rights/consent checks still govern serving it. Report suspected exposures privately without posting secret values.

GitHub Actions performs source validation only. There are no production deployments, GitHub Pages publishing, registry publishing or production secrets. Domain, hosting, SMTP, scanner, backups and institutional policy/content readiness still need their own authorization and environment validation.

## Further reading

- [Project requirements](PROJECT_BRIEF.md) and [decisions](docs/DECISIONS.md)
- [Local operations](docs/LOCAL_OPERATIONS.md)
- [Data model](docs/DATA_MODEL.md) and [website studio](docs/WEBSITE_STUDIO.md)
- [Security boundaries](docs/SECURITY_CHECKLIST.md)
- [Deployment readiness limitations](docs/DEPLOYMENT_READINESS.md)
- [Repository maintenance and future ERP separation](docs/REPOSITORY_MAINTENANCE.md)
