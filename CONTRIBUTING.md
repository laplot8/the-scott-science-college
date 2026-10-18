# Contributing

This is private source for local demonstration and evaluation. Production deployment is not currently authorized. Read `AGENTS.md`, `PROJECT_BRIEF.md` and `docs/DECISIONS.md` before making changes.

## Branches and review

- `main`: verified demonstration baseline. Integrate reviewed pull requests after CI passes.
- `develop`: integration for ongoing work.
- Create a short-lived `feature/`, `fix/`, `refactor/`, `docs/`, `test/`, `release/` or `hotfix/` branch only for actual work. Branch from `develop` unless fixing the stable baseline urgently.
- Use Conventional Commits, for example `fix: improve missing-page navigation` or `docs: clarify local setup`.
- Never force-push shared branches or fabricate historical commits. Review the diff, scope and CI results before merging. A local demo tag does not authorize production.

The owner requested separate private copies under two personal accounts. Their initial baseline matches. Review subsequent changes through each repository’s pull request workflow; do not use destructive `git push --mirror` or overwrite divergent history. See [repository maintenance](docs/REPOSITORY_MAINTENANCE.md).

## Verify a change

Install the versions pinned in the manifests with `pnpm install --frozen-lockfile`. Follow the README for MongoDB, Mailpit and private local configuration. Run `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm test:integration`, the relevant Playwright suite and `pnpm build`. Browser suites own isolated synthetic databases; run suites sequentially when they share a test port or output directory.

Keep UI tokens and shared components centralized. Preserve truthful content, live approval/consent checks, private submission boundaries, existing redirects and disabled real intake. Include regression coverage for defects. Report commands actually run and limitations; do not claim unavailable hosted or production checks passed.

## Repository safety

Never stage credentials, real environment files, private documents, database snapshots, inquiry exports, logs, traces or raw audit archives. `.local/`, `docs/evidence/` and raw `content/imports/` stay local. Approved public media is allowlisted and hash-checked in `content/public-assets/`; it is not a generic upload folder. Recheck both secret scanning and staged filenames before every push. A private repository is not confidential-record storage.

Use the existing `.env.example` only as a template. Create operator accounts privately; do not add shared passwords. Report suspected credential exposure privately to the owner and rotate affected credentials; never put secret values in an issue or pull request.

## Scope

Next.js provides both the website and its backend. The existing `apps/web` workspace remains in place. The future college ERP is a separate planned system; its architecture and repository must be evaluated later. Do not add ERP modules or a separate Express server here. No deployment, domain/DNS change or production migration follows from a commit, merge, build or demo tag.
