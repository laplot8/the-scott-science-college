# Test report — Prompts 23–25

Executed locally on 15 October 2026, Windows PowerShell, Node24.18, pnpm11.25, retained loopback MongoDB/Mailpit. This report records actual checks; it is updated at each checkpoint. No Docker/hosted CI/real production delivery is claimed. Test coverage source: [MATRIX.md](../apps/web/tests/MATRIX.md).

## Phase 23

`pnpm exec vitest run tests/unit tests/integration`: **96 passed**, 28 files. `pnpm build`, typecheck and lint passed. Production quality suite: **9 passed** across Chromium/Firefox/WebKit; twenty URLs per engine with unique metadata, H1/canonical/robots/social tags, responsive overflow and whole-document axe; crawler zero unexpected broken paths; nine exact redirects, expected 404s, query controls, icons, keyboard, zoom/reduced-motion/history. Latest targeted Chromium rerun after lean CSP-safe schema initialization: 3 passed. Repeated cases are not added to totals. Actual Lighthouse/known limits: [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md).

## Phase 24 current results

`pnpm exec vitest run tests/unit tests/integration`: **98 passed**, 29 files, including runtime log redaction and exact isolated-container env boundaries. Shared UI suite: 11 initially passed; one stale delivery-text assertion was corrected then the case reran and passed. Thus all **12 distinct shared cases passed**. Existing stale feedback assertions were updated to the real current support form; these corrections did not weaken application behavior. Shared tests now use fresh isolated DBs instead of adding synthetic submissions to the ordinary database.

Actual critical-workflow progression and final build: [workflow-results.json](evidence/phase-24/workflow-results.json). The runner stops on a failed command. Local raw logs remain ignored at `.local/release-checks`. Final counts are consolidated in the phase checkpoint/release report only after every required suite finishes. Every browser evidence directory is redirected to phase24 paths, preserving earlier captures.

Actual service drill: **five checks passed**, [resilience.json](evidence/phase-24/resilience.json): production standalone health, stopped Mongo safe503/request ID/outage UI, same-process reconnection and Retry after restart, real SMTP outage queued-once idempotent inquiry, Mailpit restart + retry CLI delivering both legs. Only newly spawned services on27019/1026/8026/4300 were stopped. Databases and Mailpit files were retained. [Outage](evidence/phase-24/database-outage.png), [recovered](evidence/phase-24/database-recovered.png).

`pnpm db:check` passed against the real service; `pnpm healthcheck` returned app/database healthy and a request ID against the owned running browser-test server. Frozen online install passed; offline metadata gap is documented. `pnpm audit:dependencies` passed with **one explicit dev-only high-severity exception**, while `pnpm audit --prod --json` reported zero production advisories; no claim of zero total vulnerabilities. Details: [SECURITY_CHECKLIST.md](SECURITY_CHECKLIST.md). CI and both Compose files parsed, all action references are immutable, no error bypass/deploy job exists. Docker/hosted CI remain unrun.

## Final phase 25 results

The complete final HTTPS quality matrix passed **15 cases** across Chromium, Firefox and WebKit with no skips, flakes or unexpected failures. It checks 20 public/entry/detail routes, 20 authenticated studio views, responsive overflow, axe, metadata, crawling/redirects, keyboard/history/zoom/reduced motion, gallery and 404 behavior. The five-width release matrix produced **504 PNGs**. [Final runner result](evidence/phase-25/quality-results.json), [phase 25 detail](PHASE_25_VALIDATION.md).

Across this batch, **168 distinct automated tests passed**: 98 unit/integration, 55 feature browser and 15 quality browser cases, plus five real service-outage checks. Earlier nine quality cases are included in the final 15. Historical totals and repeated targeted runs are not added again. [Consolidated release report](PHASE_23_25_VALIDATION.md) records exact files, hashes, screenshots, cleanup and remaining launch limitations.
