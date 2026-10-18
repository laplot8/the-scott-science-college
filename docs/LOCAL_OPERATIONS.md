# Local operations and recovery

Current Master Prompt03 maintenance: see [validation](MASTER_PROMPT_03_VALIDATION.md), [exact files](MASTER_PROMPT_03_FILES.md) and [screenshots](evidence/master-03/SCREENSHOTS.md). Same app/data/gates. Live consent-checked image resizing, targeted shell/home queries, accessible recovery/confirmation/editor changes and enlarged-text navigation are verified. Functional/build/CI policy pass locally; final performance comparison is inconclusive because independent empty-page CPU calibration deteriorated. Stable-host performance, real assistive technology, hosted CI/Docker and deployment/institutional gates remain outstanding. Review4500 and owner3000 are retained; no live launch is authorized.

## Current non-disruptive engineering review

Master Prompt02,16 October2026: retain the owner's active3000 preview. For an independent production review in this same app, PowerShell uses `$env:SCOTT_BUILD_DIR='.next-engineering'; pnpm build`; from `apps/web`, set the same variable plus `HOSTNAME=127.0.0.1`, `PORT=4500`, `APP_URL=http://127.0.0.1:4500`, then `node scripts/start-production.mjs`. On macOS/Linux use command-local environment assignments. Only `.next` and `.next-engineering` are accepted. Unset the optional flag to use the standard build. The helper pins persistent MEDIA_ROOT before changing into standalone, copies only generated static/public assets, and does not copy or reset database/private media.

After this build, the same `SCOTT_BUILD_DIR` selects `node scripts/check-standalone-image-runtime.mjs` from repository root. The optional `STANDALONE_IMAGE_REPORT` stores its actual result. Stop only a newly owned review process before rebuilding its directory on Windows: a loaded native Sharp DLL can prevent replacement. Never interrupt the retained owner preview without authorization. A cold development health request can take longer than the ordinary10-second probe; allow a bounded longer readiness check before diagnosing failure. No restart was needed in this maintenance.

Compose now gives optional development/staging web instances separate persistent media volumes and explicit MEDIA_ROOT; the production image prepares `/app/media` for its node user. Runtime data and `.next-engineering` stay outside the image build context. These are configuration changes only: Docker is unavailable here, so volume permissions/image execution remain to be verified on a Docker host. Before staging real photographs, restore the exact reviewed media copies from an access-controlled backup and verify hashes/approvals; an empty volume is not a media migration. Never use `down -v` or overwrite ordinary data to reproduce these checks.

`SCOTT_RESILIENCE_EVIDENCE_DIR`, `SCOTT_DATA_AUDIT_REPORT`, `SCOTT_DEPENDENCY_EVIDENCE_DIR` and `SCOTT_REDESIGN_EVIDENCE_ROOT` redirect current evidence without touching historical reports. Real outage tests own separate Mongo27019/SMTP1026/Mailpit8026/app4300 and preserve their data. Keep those tests separate from the engineering dev suite using4300 and run dev suites sequentially. The readonly audit defaults to existing local configuration; it refuses a non-loopback database and never changes approval records.

Same repository: Node **24.18+ within 24**, pnpm **11.25.0**, MongoDB and Mailpit. Next provides both website rendering and backend; no Express service. Preserve existing private configuration and databases. No default editor password exists.

## Windows PowerShell

From repository root: `pnpm install --frozen-lockfile`, `pnpm setup:local`. Setup preserves `.env.local` and creates a random secret only if missing. Start installed MongoDB/Mailpit as documented in README or `docker compose up -d mongo mailpit`. Then `pnpm seed`, `pnpm db:check`, `pnpm dev`. App 3000, MongoDB loopback27018, SMTP1025, Mailpit8025. `pnpm healthcheck` tests the real app health endpoint; a different local app can use private `HEALTHCHECK_URL`. Do not print environment contents.

## macOS / Linux

Install the same Node/pnpm versions, use official MongoDB and Mailpit packages or Docker Compose. From the cloned repository:

```sh
pnpm install --frozen-lockfile
pnpm setup:local
docker compose up -d mongo mailpit
pnpm seed
pnpm db:check
pnpm dev
```

Native equivalent: `mongod --dbpath /your/private/scott-data --bind_ip 127.0.0.1 --port 27018`; `mailpit --smtp 127.0.0.1:1025 --listen 127.0.0.1:8025 --database /your/private/mailpit.db`. Create your private data directory first. Supply `MONGOD_BINARY` / `MAILPIT_BINARY` paths to the resilience script on those platforms; this host's actual executed drill was Windows.

`pnpm editor:create` prompts for email/name/role or reads EDITOR_EMAIL/EDITOR_NAME/EDITOR_ROLE; supply EDITOR_PASSWORD privately in the process environment. Use WebsiteAdmin/WebsiteEditor. Existing-account overwrite is refused. Separate purpose permissions and password/session behavior: `WEBSITE_STUDIO.md`. Private forms/scanner/email: `PRIVATE_SUBMISSION_WORKFLOWS.md`. Admission intake stays disabled until approved.

## Reproducible checks

- `pnpm build`, `pnpm start`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm test:integration`.
- `pnpm test:e2e`, `node scripts/verify-workflows.mjs`, `pnpm test:quality`, `pnpm audit:links`, `pnpm audit:dependencies`.
- Browser runtimes: `pnpm --filter @scott/web exec playwright install chromium firefox webkit` (Linux CI adds `--with-deps`). Installed Edge is used for Windows Chromium checks.
- Full production quality walkthrough uses loopback HTTPS4100 proxying `next start`4101 so WebKit receives Secure cookies correctly. OpenSSL is required (`OPENSSL_BINARY` can select it; Windows default uses Git's OpenSSL). The helper creates a two-day localhost-only test certificate/private key in ignored `.local/quality-tls`, using its own config file. It does not install a trust certificate or change system/browser security. Only the test context ignores that local self-signed certificate. `SCOTT_QUALITY_HTTPS=0` is for public-only HTTP audit reproduction; authenticated production WebKit checks require HTTPS. CI defaults to HTTPS.
- Production standalone: `pnpm start` after a build, with private APP_URL/PORT/HOSTNAME/environment selected. This copies static/public assets and starts the emitted standalone server, binding loopback by default. The old `start-private-production.mjs` helper delegates to the same implementation for compatibility. No application data is deleted/copied by that helper.
- Production-like checks also run `next build` + `next start`; Next warns to prefer the standalone server with standalone output. Actual behavior is tested; the release also verifies its standalone server.
- Actual outage drill: from `apps/web`, `node --conditions=react-server --import tsx scripts/verify-resilience.ts`. It creates/owns separate services on Mongo27019, SMTP1026, Mailpit8026 and app4300, preserves its ignored data, and stops only its child processes. It never stops a user's conventional services.

## Docker local staging

Development Compose retains Mongo and Mailpit named volumes; optional app profile retains its existing Dockerfile. `Dockerfile.production` is a multi-stage standalone image running as node with a healthcheck and no dev server. `.dockerignore` excludes private envs, runtime data, caches, logs and evidence. `docker compose -f compose.staging.yaml up --build -d` binds only app4400 and inbox8027 to loopback; Mongo is internal, with persistent separate staging volumes. The explicit LOCAL_CONTAINER_STAGING flag permits only localhost APP_URL, host `mailpit` and exact isolated database `mongodb://mongo:27017/scott_local_staging`; it cannot permit a public HTTP origin or another database. Keep it false outside that profile. Uploads still fail closed without antivirus. **Docker is unavailable on the validation host: YAML/static configuration was checked, image build/start remain unverified.** Do not describe a successful Docker run until one is recorded.

## Backup and restore

Choose access-controlled, encrypted storage outside version control. Confirm retention/backup consent and restrict operator access. Official Database Tools are required; this host did not have an exercised dump/restore workflow. For the loopback development service, a manual example is `mongodump --uri mongodb://127.0.0.1:27018 --db scott_local --archive=/private/path/scott-backup.archive --gzip`. Windows uses a private absolute path; never put real credentials in the command line. For authenticated servers prefer a protected Database Tools config file and the approved secret system. Back up approved media `.local/media`, private env separately and any required Mailpit database only under the retention/access policy. Private CV/screenshots are inside MongoDB.

First restore into a **new** reviewed namespace, e.g. `mongorestore --uri mongodb://127.0.0.1:27018 --archive=/private/path/scott-backup.archive --gzip --nsFrom='scott_local.*' --nsTo='scott_restore_review.*'`. This guide does not use `--drop`, reset a live database, or authorize overwrite. Verify document counts, indexes, timestamps, media hashes, role/capability access, email outbox state and private/public visibility on the restored copy. Record the actual successful drill before launch. Disable sending to real recipients during rehearsal. Real disposal/restore-overwrite requires specific owner/operator approval.

## Troubleshooting

Key-only environment errors identify missing settings without echoing secrets. Health503: check owned Mongo listener, data path, DB access and logs; retry after recovery. SMTP failure: saved records remain pending; restore the configured SMTP service, then run `pnpm --filter @scott/web email:retry`; never resubmit changed data just to resend a receipt. Missing scanner: configure private clamd and current signatures; do not disable upload validation. 401/403: current session, enabled account, website role and explicit confidential grant are distinct. Port collision: stop only a process you own or choose an unused test port. Never erase a database/volume to fix a startup issue. `docker compose down -v` is destructive and not an authorized routine cleanup.

## Owner-authorized source media

The ordinary source migration now populates the website; use `SOURCE_WEBSITE_IMPLEMENTATION_REPORT.md` and `SOURCE_MIGRATION_VALIDATION.md`. Preserve `apps/web/.local/media` alongside the Mongo asset records. `MEDIA_ROOT` can point to an absolute protected persistent media mount; `pnpm start` defaults it to the current retained local folder before standalone changes directories. Raw `node apps/web/server.js` in a deployed standalone checkout needs the operator-selected media mount. Runtime media/private environments/data are excluded from tracing and must never be baked into the image. Native Sharp companion DLL/shared-library files are explicitly included in traced output. Run `node scripts/check-standalone-image-runtime.mjs` after a build, and verify a real `/_next/image` response is resized rather than silently returning original bytes. CI includes that gate; hosted execution is still unrun. `node scripts/restore-source-media.mjs` only restores missing files with exact approved source/processed hashes; mismatches stop for review.
