# Safe Integration Instructions — Scott Source Review

This ZIP contains an updated **full source snapshot**, **not** a safe overwrite of any later version of the original repository.

## Apply through Codex or a qualified engineer

1. Check out a clean branch from the actual existing repository. Confirm `git status` clean; back up any uncommitted changes.
2. Read `PATCH_MANIFEST.json`; every `modified` entry has SHA-256 values from the reviewed original upload. Check actual current target files against the `original_sha256` value before copying or applying its patch. If hashes differ, stop and manually reconcile a three-way diff.
3. Use `SCOTT_REVIEW_CHANGES.patch` as the reviewable candidate diff (all changes in originally present text files). New files are packaged separately in this full archive. Do not blindly replace whole directories or user data.
4. Preserve existing production secrets, database records, private media and institutional policy decisions. Never copy `.env` files or credentials from this archive.
5. Apply **only** accepted changes; inspect role permissions, financial invariants and publication state transitions, then run `pnpm install --frozen-lockfile` with the repository's required Node 24 and pnpm 11.
6. Validate `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:integration`, `pnpm build`, plus `pnpm erp:typecheck`, `pnpm erp:lint`, `pnpm erp:test`, `pnpm erp:test:integration`, `pnpm erp:build`. For browser E2E, use the project scripts and safe isolated test services; capture results and failures accurately.
7. Verify WebsiteEditor/WebsiteAdmin workflows, empty and failed records, approved images, mobile focus, logout, ERP student/teacher/clerk/principal/finance boundaries, record freshness, duplicate submissions, reset mail, financial approval and reports. Check browser console and axe results at desktop/mobile widths.
8. Do not migrate real databases, run backup restoration, deploy, modify DNS, or issue external messages as part of this merge. Stop and report unresolved conflicts or policy/security blockers.

## Font asset paths to keep from original working tree

- `apps/web/src/app/fonts/source-sans-3-normal.woff2`
- `apps/web/src/app/fonts/source-serif-4-normal.woff2`
- `apps/web/src/app/fonts/source-serif-4-italic.woff2`
- `apps/erp/assets/reports/NotoSans.ttf`
- `apps/erp/assets/reports/NotoNaskhArabic.ttf`

## Root scripts

Added `pnpm erp:migrate` and `pnpm erp:admin:create` as aliases only. These can change database state when executed; run **only** in an approved, isolated environment after confirming the ERP configuration accepts the target runtime. `pnpm migrate` is not a verified root command.
