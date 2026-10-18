# Private repository setup and 404 refinement — 18 October 2026

The owner explicitly confirmed two separate personal owners. GitHub created and reports these repositories as private, default branch `main`, with Pages disabled:

- [umarazamdev/the-scott-science-college](https://github.com/umarazamdev/the-scott-science-college)
- [laplot8/the-scott-science-college](https://github.com/laplot8/the-scott-science-college)

At initial inspection, the local repository had no commits, no remote and an unborn `master` branch. No legitimate history, tag or worktree was removed. GitHub CLI keyring authentication was verified separately for both personal accounts without printing tokens. Local commit identity uses the first confirmed account’s GitHub noreply address; global Git configuration is unchanged. This is one genuine initial source baseline, not reconstructed phase history.

## Source boundary and organization

The existing `apps/web` application and feature architecture remain. The root README now documents actual pinned versions, environment setup, MongoDB/Mailpit, safe initialization, CMS bootstrap, testing, directory responsibilities and deployment limitations. CONTRIBUTING, EditorConfig, Git attributes and issue templates establish review and commit conventions. Repository maintenance explains separate ownership, `main`/`develop`, privacy, independently reviewed future changes and future ERP separation.

The proposed source audit covers all candidate files before staging. Generated environments, local databases, uploads, operator credentials/sessions, raw imports, local handoffs, archives and approximately 2.7 GB of test evidence remain on the local machine. Only 34 source-approved public media files and the existing generic interface placeholder are packaged; SHA-256 and provenance checks pass. No private submission records or database dump is included. The curated source catalogue is authorized public-site material, not an export of the retained runtime database.

`scripts/audit-repository.mjs` checks filenames, sizes, private-key markers and credential-bearing URLs and can produce a local snapshot for independent scanning. Two exact nonfunctional URL credentials in rejection tests are documented narrow exceptions to that URL heuristic; tests are not broadly excluded. Gitleaks 8.30.1 with default rules independently reported zero findings against the proposed source. The downloaded scanner’s SHA-256 was checked against the official GitHub release digest. Git history is scanned after committing as well.

The final physical-source/tree comparison caught an overly broad new `uploads` ignore pattern matching the existing generic API route. The rule now targets runtime data directories, and the unchanged fail-closed `/api/uploads` source is included. The audit now compares every physical source, script and test file with the proposed Git set and explicitly requires this endpoint. Its negative regression check detected the exclusion before correction, then passed with the narrowed rule. The final snapshot contains570 files, with no runtime uploads added. Superseded hosted runs were canceled to verify the corrected snapshot.

## 404 experience

The App Router `not-found.tsx` now has a large responsive 404 number, a clear Page Not Found H1, the requested recovery message, an ivory surface, navy text and restrained motion. Shared header/footer and buttons remain. Back to Home and Contact are real links; Go Back returns through a known internal navigation/referrer or falls back to Home. Modified clicks and no-JavaScript navigation retain real link semantics. Reduced motion disables the entrance effect. No extra layout wrapper or catch-all 200 page was introduced.

Responsive captures, visually inspected locally:

- [Desktop1440](evidence/repository-04/chromium-404-1440.png)
- [Mobile390](evidence/repository-04/chromium-404-390.png)

These evidence links are local artifacts intentionally excluded from Git.

## Actual local validation

| Command/check                                                                            | Result                                                                                                         |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile --offline`                                               | Passed; already up to date, no dependency version changes                                                      |
| `pnpm typecheck`                                                                         | Passed                                                                                                         |
| `pnpm lint`                                                                              | Passed after replacing a native recovery anchor with Next Link                                                 |
| `pnpm format:check` / final Prettier checks                                              | Passed                                                                                                         |
| `pnpm test -- --maxWorkers=1`                                                            | 104 tests passed in 31 files; the extra flag followed `--`, so this run did not enforce one worker             |
| `pnpm test:integration -- --maxWorkers=1`                                                | 60 tests passed in 18 files, isolated synthetic databases                                                      |
| `pnpm --filter @scott/web exec playwright test --config playwright.repository.config.ts` | 12 passed across Chromium, Firefox and WebKit                                                                  |
| `pnpm --filter @scott/web exec playwright test --config playwright.ux.config.ts`         | 31 passed; two WebKit cases ran before enhancement readiness                                                   |
| WebKit rerun with `--grep 'gallery album typing\|superseded responses'`                  | 2 passed after explicit readiness waits; all 33 UX case identities verified across sweep/rerun                 |
| `$env:SCOTT_BUILD_DIR='.next-engineering'; pnpm build`                                   | Final production build passed without replacing owner dev output                                               |
| `node scripts/check-standalone-image-runtime.mjs` with the same build directory          | Native WebP resize 200×100 → 32×16 passed                                                                      |
| `node scripts/validate-ci.mjs`                                                           | YAML, pinned actions, least privilege, required validation, artifact allowlist and no deployment policy passed |
| `node scripts/audit-repository.mjs --snapshot`                                           | No forbidden proposed source files or credential-bearing URLs                                                  |
| Gitleaks `dir <snapshot> --redact`                                                       | Zero findings                                                                                                  |
| `node scripts/check-public-assets.mjs`                                                   | 34 approved files and interface placeholder hashes passed; database unchanged                                  |
| `pnpm audit:dependencies`                                                                | No blocked advisories; one existing exact dev-only braces exception expires 15 November 2026                   |

The initial sandboxed Vitest worker could not start; normal local process access resolved that environment failure. The first 404 browser run had three assertions requiring the identical DOM header instance; Next legitimately remounts the root shell for unmatched routes. The corrected check verifies one actual shared header/footer and recovery behavior, and all 12 cases passed. Two broader WebKit tests now wait for hydration before asserting enhanced behavior; separate native/no-JavaScript coverage remains. The first cold production request timed out; warmed readiness and all following production route checks passed.

The isolated production server on4600 returned health200, missing top-level route404, unknown academic route404, `/index/courses`308→`/academics`, and the approved retired academic route308→its concise listing. Automated axe checks found zero A/AA violations on the 404 at the tested widths; this is not a full manual accessibility certification. Owner preview3000 remained healthy. No ordinary MongoDB records were changed; service-backed tests used isolated synthetic databases.

## GitHub validation status

The baseline `d92c073` was committed after the source/hash/secret review and pushed successfully to `main` and `develop` in both private repositories. No force push, remote replacement or reconstructed history was used. Both accounts’ `main` protection requests were rejected with HTTP403: their plans require GitHub Pro for this private-repository feature. Protection is **not active**; both repositories remain private. The maintenance guide records manual review/CI expectations and the plan limitation.

The workflow is active, validation only, and now supports an explicit `workflow_dispatch` trigger. Hosted run results are inspected separately below; local success does not claim hosted success. No Pages, deployment or production secret was added. The initial snapshot contains 569 reviewed files; the brief’s legacy repeated-CR line endings were normalized without changing its requirement text so `git diff --cached --check` passes.

First manual runs [umarazamdev](https://github.com/umarazamdev/the-scott-science-college/actions/runs/39114801459) and [laplot8](https://github.com/laplot8/the-scott-science-college/actions/runs/39114804859) completed their core verification successfully before being canceled as superseded. An older production browser assertion still expected the previous404 heading; it now expects Page Not Found. The corrected existing production Gallery/Contact/404 test also passed locally against the isolated production build (Chromium, HTTPS, synthetic database).

The initial hosted run warned that the old action pins used deprecated Node20 and that ubuntu-latest would migrate the following day. Current official releases and their Node24 runtime/input metadata were verified through GitHub: [checkout7.0.1](https://github.com/actions/checkout/releases/tag/v7.0.1), [setup-node7.1.0](https://github.com/actions/setup-node/releases/tag/v7.1.0), [upload-artifact7.0.2](https://github.com/actions/upload-artifact/releases/tag/v7.0.2), [pnpm/action-setup6.1.0](https://github.com/pnpm/action-setup/releases/tag/v6.1.0). The workflow now pins those exact commit SHAs and Ubuntu24.04. Application dependencies were unchanged. Local YAML/CI policy and secret scans passed after the update; final hosted runs are recorded below.

## Changed implementation and configuration

- `apps/web/src/app/not-found.tsx`
- `apps/web/src/app/refinements.css`
- `apps/web/src/components/ui/safe-back-link.tsx`
- `apps/web/src/components/layout/route-scroll.tsx`
- `apps/web/tests/unit/safe-back-link.test.tsx`
- `apps/web/tests/e2e/design-home.spec.ts`
- `apps/web/tests/repository-e2e/not-found.spec.ts`
- `apps/web/tests/quality-e2e/recovery.spec.ts`
- `apps/web/tests/quality-e2e/walkthrough.spec.ts`
- `apps/web/tests/ux-e2e/refinement.spec.ts`
- `apps/web/playwright.repository.config.ts`
- `.gitignore`, `.editorconfig`, `.gitattributes`
- `.github/workflows/ci.yml`, `.github/ISSUE_TEMPLATE/bug_report.yml`, `.github/ISSUE_TEMPLATE/config.yml`
- `README.md`, `CONTRIBUTING.md`, `AGENTS.md`, `package.json`
- `PROJECT_BRIEF.md`: line-ending normalization only
- `scripts/audit-repository.mjs`, `scripts/check-public-assets.mjs`
- `content/public-assets/`: 34 approved files
- `docs/REPOSITORY_MAINTENANCE.md`, `docs/CI_OPERATIONS.md`, this report and the portable decisions update
- Local-only memory and audit evidence remain ignored.

**No production deployment was performed or authorized.** No ERP modules, live intake activation, institutional approval, database reset or DNS change occurred. GitHub Actions contains validation only. Optional demo tagging awaits the final committed baseline/hosted evidence; no production release is implied.
