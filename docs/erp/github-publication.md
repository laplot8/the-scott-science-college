# Owner-authorized ERP source publication

25 October2026. After completed local Phase17 checkpoint `27c1b04`, the owner explicitly requested “ab ye sara kuch push kro github me” (push all this to GitHub). This authorizes publishing the existing ERP source branches to the verified primary private repository. Earlier no-push statements remain historical for completed local batches; this approval does not grant PR creation, merging, further integration promotion, release tags, secondary-repository synchronization or deployment.

## Exact scope

Destination: existing private `umarazamdev/the-scott-science-college`, configured `origin`. Git transport login verified as `umarazamdev`, with push permission. Connected GitHub plugin uses a different identity without this repository's access; verified existing Git CLI authentication is used instead. No token or credential is copied into source, URLs or command arguments. Secondary `laplot8` remote remains untouched.

Publish18existing `feature/erp-*` refs plus `integration/erp` using explicit same-name refspecs, `--atomic`, ordinary non-force push and no tags. Preserve both blueprint commits/history: `feature/erp-blueprint` retains its own1964181checkpoint; the later implementation ancestry contains a6bf83f. No rebase, rewrite or synthetic replacement of either history.

| Ref                        | Existing local checkpoint before publication metadata                |
| -------------------------- | -------------------------------------------------------------------- |
| feature/erp-blueprint      | 1964181                                                              |
| feature/erp-bootstrap      | a2d7d8a                                                              |
| feature/erp-identity       | 124f135                                                              |
| feature/erp-registry       | 8376269                                                              |
| feature/erp-scheduling     | b638979                                                              |
| feature/erp-attendance     | fdf3815                                                              |
| feature/erp-learning       | fe92057                                                              |
| feature/erp-assessments    | 2b241ae                                                              |
| feature/erp-communications | cdf4960                                                              |
| feature/erp-fees           | 2ce5004                                                              |
| feature/erp-payroll        | 4c477b0                                                              |
| feature/erp-dashboards     | bfebad7                                                              |
| feature/erp-ai-read        | 21d92e2                                                              |
| feature/erp-ai-actions     | 1964806                                                              |
| feature/erp-reports        | 110247b                                                              |
| feature/erp-hardening      | e5bb73b                                                              |
| feature/erp-uiux           | f1fa12b                                                              |
| feature/erp-local-demo     | 27c1b04; publication metadata is an additive commit on this ref      |
| integration/erp            | e5bb73b; publish existing reviewed15baseline without local promotion |

Latest complete application/source handoff is on **feature/erp-local-demo**. `integration/erp` deliberately retains the approved15baseline; `main`, `develop`, `feature/website-uiux` and collaboration/fix refs retain their existing remote heads. No `--all`, `--mirror`, force push or automatic merge. No PR or release tag is created. Next review target remains feature→integration/erp, then integration/erp→develop only on separately authorized review/promotion; develop→main is separately gated.

## Verification and confidential data

Before publication: clean working tree at27c1b04; actual19ref tips inspected for forbidden private paths; all28local commits scanned with explicit `--all` Gitleaks history option, zero leaks. Repository source audit871files/0failures before this metadata. Final publication metadata is separately committed/scanned before push. Existing applicable application checks remain52unit/213DB/57built-browser/9demo plus strict types/lint/build, clean-clone and independent restore evidence in prompt-17-validation.md. Publication changes only documentation, so business tests are not fabricated as rerun. The Phase17 exact22file inventory describes27c1b04, preceding this separate publication record.

Credentials/MFA secrets, `.env`, database/file stores, certificates, raw screenshots/PDFs, backups/keys and local continuation records stay ignored/local. The repository contains source and synthetic seed instructions, not the owner's populated runtime database or private account packet. Historical phase branch dependencies are preserved as historical snapshots; use the latest tested feature for the current security-patched application. Incomplete requirements/live approvals remain in acceptance-matrix.md and live-approval-checklist.md.

The configured workflows are verification-only. Website checks run on main/develop pushes or PRs; ERP checks run on PR/manual dispatch. Merely pushing these ERP refs does not demonstrate hosted CI success. Do not create a PR/dispatch/deployment simply to manufacture a green badge. Remote branch hashes, unchanged protected/website refs and private repository status must be verified after push before reporting success. Raw transport evidence belongs in ignored `.local/erp/github-publication-*` logs.
