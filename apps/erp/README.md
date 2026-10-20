# Scott ERP local application

Separate local Next.js application; public website and its studio/portal remain at apps/web. All data here is synthetic. No production environment, deployment, public chatbot, external notifications or real imports are enabled. Institutional policies are unapproved.

## Setup

Use repository Node24.18.0/pnpm11.25.0 and `pnpm install --frozen-lockfile`. From the root run `pnpm erp:setup`, `pnpm erp:db:check`, then `pnpm erp:dev`. This creates a new authenticated single-member replica set on127.0.0.1:27028, private ERP database users, separate Mailpit1035/UI8035, and an untrusted local TLS certificate. It never modifies website Mongo27018, mail1025/8025 or data. No shared session/environment is read.

On this Windows host setup uses existing Mongo8.3 and workspace Mailpit binaries; elsewhere set MONGOD_BINARY/MAILPIT_BINARY/OPENSSL_BINARY to installed official binaries. Native setup is the verified equivalent to Compose; Docker is not required. CI provisions native dependencies and runs verification only. No container topology is claimed tested locally.

ERP origin is `https://127.0.0.2:3443`. The certificate is local/self-signed; system hosts and trust are not changed. HTTP3100 rejects direct browser requests with a TLS hint. Next attaches directly to the HTTPS server. Local development uses Next's supported Webpack mode because Turbopack dev cold-start reloads prevented reliable hydration on this host; optimized builds retain Turbopack. Host validation and independent IP host isolate ERP cookies from localhost/127.0.0.1 website cookies. Occupied ports fail explicitly. Do not weaken browser/system security globally to trust the certificate; automated test contexts use this local certificate only.

Generated private files stay in root `.local/erp` and apps/erp `.env*.local` (ignored and permission-restricted). The operator/root database identity is used only by provisioning. Runtime has per-collection permissions within its own DB, append-only audit access and read-only migrations. It cannot read the website database or drop databases. Migrator is separate and scoped to one DB. No secrets/default passwords are committed or printed.

Setup is additive/idempotent and preserves existing credentials/data. It creates demo and isolated identity/E2E test DBs. `pnpm --filter @scott/erp migrate` applies versioned additive indexes only, never syncIndexes or destructive migrations. Explicit demo/test reset requires exact ERP_MODE/ERP_DATABASE_NAME, matching ERP_RESET_CONFIRM and `--confirm-local-reset`; it uses only the scoped migrator, retains audit/schema, refuses every website/non-demo target and is never automatically run by setup. Do not reset retained data without scope-specific authorization.

## Synthetic identity setup

After setup, run `pnpm --filter @scott/erp bootstrap` once. The generated first Principal's credentials are in ignored, permission-restricted `.local/erp/bootstrap-login.json`; do not commit or paste them into logs. Repeating bootstrap preserves existing accounts/passwords. Sign in and enroll an authenticator with its current code before accessing privileged features; save the once-displayed recovery codes privately. No MFA bypass exists. Password reset messages are captured only by the separate local Mailpit UI at `http://127.0.0.2:8035`; the server starts the leased outbox worker automatically. A one-pass worker can also run with `pnpm --filter @scott/erp worker`.

Working identity screens include sign-in/out, account/password/MFA management and explicitly authorized account creation/status/role changes. [Identity security](../../docs/erp/identity-security.md) describes session, field, file and permission boundaries. All local accounts use synthetic .test/.invalid email addresses.

## Registry and timetable operation

After sign-in/MFA, open Academic registry. Create a Draft synthetic academic year, activate it, then create program/grade/sections, subjects/offerings and synthetic people. Link people only to enabled matching-role ERP accounts. IDs must start DEMO- and names Synthetic. Academic dates use Asia/Karachi local dates; end dates are exclusive. Enrollment/transfer/history, own/allocated rosters, encrypted guardian consent and CSV preview are working. CSV never writes/imports data. No real data is authorized. Read [registry implementation](../../docs/erp/registry-implementation.md) for field guards and limits.

Principal's explicit scheduling grants enable Class timetable editing; Clerk gets operational read, Teachers their own assigned lessons and Students their dated enrolled section. Create explicit Period, SchoolDayCalendar TeachingDay/Holiday and optional Room settings. Record verified dated TeacherEligibility, then bind it to the registry allocation. Declare synthetic TeacherDayAvailability for replacement lookup. Create a timetable draft/window, add concrete dated lessons, save, then publish with a reason. Publication rechecks eligibility and teacher/section/room conflicts transactionally. To replace a publication, select its basedOn ID and exact window. Restore republishes a historical snapshot with current validation; prior snapshots stay intact. Weekly/list/print views use the same guarded API. Replacement availability is read-only and assigns no lecture/pay.

Setup/migrations3–4 add new module grants only to previously full-default synthetic assignments, revoke affected sessions and preserve restricted assignments. Sign in again after first migration. Existing credentials and academic data are never overwritten. New records/default policies are for synthetic demonstration; no live calendar, delegation, qualification, consent, absence or retention approval follows. Attendance/learning/assessment/finance modules remain later phases. See [scheduling design](../../docs/erp/scheduling-design.md) and per-phase reports for implemented boundaries, limits and tests.

## Checks

Root commands: `pnpm erp:typecheck`, `pnpm erp:lint`, `pnpm erp:test`, `pnpm erp:test:integration`, `pnpm erp:build`, `pnpm erp:test:e2e`. Integration fixtures use scott_erp_test_identity; E2E uses scott_erp_test_e2e/TLS3444/internal3101. Never point tests at demo or website databases. Readiness `/api/health` returns only a safe ready/unavailable result after credentials, replica-set, migration and rolled-back transaction check.

Use `ERP_E2E_BUILD=1` when running Playwright after `pnpm erp:build` to test the built artifact; the default tests development mode. Identity passed both modes in02; registry/scheduling acceptance uses the built artifact. Test fixtures add only to exact isolated test databases and retire E2E identities in teardown; no demo academic seed was run. Build output excludes private runtime files and environment files; it is a normal Next build for the custom local TLS server. Independent production hosting remains a later approved decision.

Phase reports live under docs/erp. Other feature modules remain unimplemented until their phases. Keep integration/erp and website/stable branches unchanged until reviewed integration is authorized; implementation branches can be stacked locally while awaiting review. No PR/push/merge is implied by these commands.
