# CI review and runbook

18 October2026 repository setup: the current workflow remains validation only and supports `workflow_dispatch`, pull requests and main/develop pushes. Official immutable pins now use checkout7.0.1, setup-node7.1.0, upload-artifact7.0.2 and pnpm/action-setup6.1.0; each declares Node24 and its used inputs were checked. Ubuntu24.04 is fixed to preserve the tested LTS image instead of tomorrow's announced ubuntu-latest migration. Gitleaks scans history; source/media allowlists run before local configuration is generated. See `REPOSITORY_SETUP_VALIDATION.md` for actual local and hosted results. Earlier runtime notes below are historical. Private branch protection remains unavailable on the current personal plans; no deployment or visibility change is implied.

Current Master Prompt03 maintenance: see [validation](MASTER_PROMPT_03_VALIDATION.md), [exact files](MASTER_PROMPT_03_FILES.md) and [screenshots](evidence/master-03/SCREENSHOTS.md). Same app/data/gates. Live consent-checked image resizing, targeted shell/home queries, accessible recovery/confirmation/editor changes and enlarged-text navigation are verified. Functional/build/CI policy pass locally; final performance comparison is inconclusive because independent empty-page CPU calibration deteriorated. Stable-host performance, real assistive technology, hosted CI/Docker and deployment/institutional gates remain outstanding. Review4500 and owner3000 are retained; no live launch is authorized.

## Current Master Prompt02 pipeline

16 October2026: the existing workflow now separates core checks from four dependent browser groups (editorial, submissions, shared, production). Each browser job gets independent Mongo/Mailpit, a35-minute bound, frozen installation and the same immutable actions/read-only permissions. Core has25minutes. The production job builds independently of development servers, preserving the standalone artifact for HTTPS/private/native-runtime checks. Shared uses `pnpm test:shared-review` then `pnpm test:engineering`; feature groups use the existing isolated workflow wrapper with engineering evidence paths. No new deploy workflow or remote repository setting was applied.

`pnpm check:ci` parses workflow and both Compose YAML files and checks pins, permissions, no bypass/deploy, required regressions and the artifact allowlist. This is local policy/syntax validation, not an actual hosted Actions run or an exhaustive GitHub schema/actionlint certification. Current commands/results: [engineering validation](ENGINEERING_02_VALIDATION.md). Required branch checks should include core and every browser matrix result; branch protection is not configured remotely.

All new evidence goes to `docs/evidence/engineering-02/`, leaving historical results untouched. CI uploads only selected public synthetic quality/interaction PNGs and safe aggregate policy/audit reports, not traces, private records, environment or raw service logs. Local detailed synthetic editor captures stay available for owner review. Existing `SCOTT_*_EVIDENCE_*` overrides and `SCOTT_WORKFLOW_OUTPUT` prevent regression runs from refreshing historical folders. Suites sharing `.next-news-e2e` run sequentially within a checkout.

Prompt 24, 15 October 2026. `.github/workflows/ci.yml` runs on pull requests and pushes to main. No deploy job exists. `contents: read`, no persisted checkout credentials, per-ref cancellation, a 35-minute bound, loopback-mapped MongoDB/Mailpit, immutable action commits, frozen dependencies and a narrowly triaged dependency gate are configured. No blanket continue-on-error is used.

Existing v4 tags were resolved with actual `git ls-remote` calls on this date:

| Action                  | Immutable commit                           |
| ----------------------- | ------------------------------------------ |
| actions/checkout        | `11d5960a326750d5838078e36cf38b85af677262` |
| actions/setup-node      | `49933ea5288caeca8642d1e84afbd3f7d6820020` |
| pnpm/action-setup       | `f40ffcd9367d9f12939873eb1018b921a783ffaa` |
| actions/upload-artifact | `ea165f8d65b6e75b540449e92b4886f43607fa02` |

YAML parsing was executed with the repository's Prettier YAML parser; a policy scan checked all four `uses` values are 40-character commit pins and no blanket error bypass exists. Compose development/staging YAML parsed as well. This does **not** claim a hosted GitHub run or Docker container execution. Those require their actual host/runner.

The job installs Node24.18/pnpm11.25, uses pnpm dependency caching, preserves the frozen lockfile, prepares private local env, seeds additive indexes/defaults, checks DB/audit/types/lint/format/unit/integration/build, installs browser dependencies and runs shared plus every feature suite, standalone production and cross-browser quality. Commands were exercised locally where available; `verify-workflows.mjs` records each exit/duration/pass summary and saves raw local logs in ignored `.local/release-checks`. Do not run browser suites concurrently against shared Next compiler output. CI uses fresh isolated fixture databases; the shared suite now has the same guard.

Only explicitly selected public synthetic quality PNGs/page/crawler/results and the aggregate dependency audit are uploaded, retained seven days. Environment files, runtime database files, CVs/screenshots from real submissions, browser traces/cookies, private messages and raw service logs are excluded. Failure artifacts must be reviewed before external sharing. Local reports contain synthetic fixtures only.

`pnpm install --frozen-lockfile --offline` initially failed because supply-chain policy metadata was absent. The online frozen install subsequently passed all 589 entries; no dependency or lockfile upgrade was needed. `pnpm audit` reports one high dev-only lint dependency advisory; `SECURITY_CHECKLIST.md` explains the precise expiring gate. Production-only audit reported zero advisories on this run. Neither result proves absence of all vulnerabilities.

Recommend required `check` status and independent review on main, no force/direct pushes, secret scanning and restricted environment reviewers. No remote repository settings were applied. Future deployment/secrets/rollback mapping is documented in `DEPLOYMENT_READINESS.md`; production CD remains disabled.
