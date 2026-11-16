# Scott Science College — Codex Merge Prompt

You have the original Scott College repository and a ChatGPT-reviewed full-source ZIP named `SCOTT_COLLEGE_REVISED_SOURCE_2026-11-14.zip`. Integrate only the reviewed, justified changes **without destroying later local work**.

- Do not replace entire `apps/web` or `apps/erp` directories blindly.
- Read `docs/SCOTT_SOURCE_REVIEW_IMPLEMENTATION_REPORT_2026-11-14.md`, `docs/SCOTT_SAFE_INTEGRATION_AND_QA.md`, `PATCH_MANIFEST.json`, and `SCOTT_REVIEW_CHANGES.patch` first.
- For every modified source file, verify original checksum before applying. If current repository checksum diverges, perform a context-aware three-way merge and report conflicts. Preserve all newer working features.
- New tests should be added only after reviewing for compatibility with the actual repository.
- Keep public website+Studio in `apps/web`, and ERP in `apps/erp` with separate databases, sessions, permissions, security and code boundaries.
- Preserve genuine institutional data, real attachments, secrets, audit records, financial accounting, attendance rules, grading and publication approvals. Do not enable external AI, browser uploads or production SMTP without separate authorization.
- Restore existing font binaries from the owner's repository; do not source replacement font binaries from this export.
- Use the actual Node/pnpm toolchain and install from lockfile. Run web and ERP lint, typecheck, unit tests, integration tests and production builds; run authenticated Studio and ERP Playwright flows with disposable synthetic fixtures. Record exact commands, output and status. Never claim a test passed if it was not executed.
- Correct any legitimate regressions introduced by this patch, without weakening security or changing policies.
- Reconcile live infrastructure blockers, including ERP `PRODUCTION` configuration mismatch, **only in a separately authorized security-reviewed task**. This merge is not deployment authorization.
- Never deploy, change DNS, send external messages, or operate on actual production data in this task.

Provide a final report detailing exact source merges, conflicts and resolutions, tests actually run with results, untouched production/policy blockers and a reasoned GO / NO-GO for further local acceptance testing.
