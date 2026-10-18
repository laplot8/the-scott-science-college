# Repository maintenance

This repository contains the public website and secured website editorial tools. It is maintained for private development, local demonstration and an approximately two-month evaluation period. Production deployment is not currently authorized.

## Ownership and synchronization

The owner requested two independent personal repositories named `the-scott-science-college`, under `umarazamdev` and `laplot8`. Each must remain private. The local remote names are `origin` for `umarazamdev` and `laplot8` for the second account. Verify `gh api user` against the intended keyring account before any remote operation. Authentication tokens must never appear in URLs, files or command arguments.

Both copies start with the same genuine initial source commit. `main` is the reviewed demonstration baseline; `develop` is the integration branch. Work on an actual short-lived branch, open a pull request, pass the checks, review and merge. These are independently owned repositories: later merges may have different commit IDs. Apply intended changes through each repository’s review workflow and reconcile divergence explicitly. Never force-push or use `git push --mirror`. Existing branches/tags must be preserved.

Branch protection availability depends on the personal account plan. Configure required pull requests and successful checks where GitHub supports them; a rejected API request or unenforced rule is a documented limitation, not an active safeguard. See [GitHub protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches).

18 October2026 actual setup: GitHub rejected `main` protection for both personal repositories with HTTP403 and “Upgrade to GitHub Pro or make this repository public to enable this feature.” Both remain private; protection is **not active**. Follow the documented review/CI workflow manually until the owners enable a supported plan. No visibility change or plan purchase was made.

## Safe source boundary

`node scripts/audit-repository.mjs` checks candidate/staged filenames, sizes, private keys and credential-bearing URLs. `--snapshot` additionally copies the proposed files into an ignored local snapshot for independent secret scanning. Run Gitleaks with its default rules and redacted reporting against that snapshot and, after committing, the Git history. These automated checks complement manual review of fixtures, documentation and asset provenance.

The following stay on the local machine: `.env.local`, credentials, signing keys, private certificates, local databases, operator sessions, uploads, raw `content/imports/`, local agent/chat handoffs, logs, generated archives and `docs/evidence/`. Historical documentation may reference that local evidence; those links do not imply the evidence is uploaded. Keep access-controlled backups separately. Do not copy runtime data into Git to reproduce a demonstration.

Only the 34 explicitly approved public images are packaged in `content/public-assets/`. `node scripts/check-public-assets.mjs` verifies the source-manifest SHA-256 allowlist and generic interface placeholder. `--restore` copies missing approved files into the ignored runtime media folder and refuses conflicting bytes. Live database consent checks still control delivery; a bundled file does not approve or publish an editorial record. Held/template media stays local.

A clean clone boots with safe empty/draft editorial data. Reproducing the owner's populated demonstration requires a separately controlled, authorized database restoration; this source repository does not contain a database dump or operator account. Do not reapply historical import/migration scripts to an existing database automatically.

## CI and validation

`.github/workflows/ci.yml` runs validation on pull requests and pushes to `main`/`develop`. It uses temporary MongoDB/Mailpit, immutable action revisions, least-privilege permissions, pinned tooling and bounded jobs. No deployment, registry publication, Pages publishing or production credentials are configured. CI data is synthetic and isolated. Only the explicitly allowlisted short-lived evidence is uploaded as workflow artifacts; never expand that list to environments, databases, traces or private exports.

Before each push, run the applicable checks from the README, review `git diff --cached --stat`, run repository safety checks and secret scanning, and confirm both target ownership and privacy. GitHub checks must be observed remotely before describing them as passed. A passing build or demo tag is not institutional approval or authorization to deploy.

## Future ERP separation

The future College Management ERP is planned separately and has no implemented modules here. Evaluate its own repository/application or another architecture later. Keep website content/authentication and confidential website submissions separate from future ERP business logic. The existing `apps/web` workspace is retained; no structural migration is required for repository setup.
