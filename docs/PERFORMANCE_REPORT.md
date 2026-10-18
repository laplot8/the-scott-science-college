# Performance measurements — Prompt 23

Current maintenance: owner-authorized real-site content/logo/photos are now integrated. See [source migration report](SOURCE_WEBSITE_IMPLEMENTATION_REPORT.md) and [current validation](SOURCE_MIGRATION_VALIDATION.md). Earlier zero-content observations and performance/capture figures below describe the dated phase23–25 snapshot. Remaining factual/legal/intake/production launch gates still apply.

Actual local lab audit, 15 October 2026. Lighthouse **13.5.0**, Node 24.18.0, Windows, installed headless Microsoft Edge 155. Production Next 16.4 build served on loopback 4200 with retained ordinary database and truthful empty/unapproved content. No simultaneous browser suite ran during the final timing set. Raw report settings/environment/timestamps: [summary.json](evidence/phase-23/lighthouse/summary.json); all `*-release.report.json`/HTML are preserved beside earlier baseline/intermediate runs. Scores are reported as measured, including intentionally low SEO.

| Page/device     | Performance | Accessibility | Best practices | SEO |     LCP | CLS |   TBT |
| --------------- | ----------: | ------------: | -------------: | --: | ------: | --: | ----: |
| Home mobile     |          97 |           100 |            100 |  66 | 2543 ms |   0 | 64 ms |
| Home desktop    |         100 |           100 |            100 |  66 |  634 ms |   0 | 18 ms |
| Contact mobile  |          97 |           100 |            100 |  66 | 2562 ms |   0 | 81 ms |
| Contact desktop |         100 |           100 |            100 |  66 |  604 ms |   0 |  0 ms |

Mobile preset: simulated Moto G Power (2022), 412×823, DPR 1.75, 150ms RTT, ~1.6Mbps and 4× CPU slowdown. Desktop preset: 1350×940, DPR 1, 40ms RTT/~10Mbps and no CPU slowdown. These are emulated lab profiles, not physical devices or real-user percentile measurements. Benchmark indexes and exact throttling are stored in each JSON.

Fixed findings: whole-document accessibility 96→100 after visible brand naming and inline-link cues; streaming fallback previously moved the footer (desktop CLS 0.186), fixed by reserving a viewport in the shared loading state (final CLS 0). Zod's caught runtime code-generation probe caused CSP issues on forms; centralized `jitless` validation prevents it without allowing unsafe-eval. A global client bootstrap was evaluated then replaced by a schema-consumer-only module, avoiding unnecessary validation code on reading pages. Final best practices is 100 on both measured pages/devices.

Known technical limits: mobile LCP remains **43–62ms above** the 2.5s target in this final simulated sample; no claim that every target passes. Framework hydration/legacy compatibility JavaScript, render-blocking shared CSS and dynamic document latency remain reported opportunities. Avoid caching away publication expiry or confidential authorization to improve a score. Fonts use existing system stacks, with no remote font request, FOUT source or new license dependency. Approved images retain `next/image`, responsive sizes and dimensions; real authorized campus media is still unavailable, so no image-heavy production performance claim is made. No animation library, embedded map, analytics script or third-party widget was added; maps remain explicit external links. Reduced motion disables transitions/animations.

SEO 66 is the actual outcome of **intentional noindex/robots blocking on local staging**. Domain/indexing/content approval must not be bypassed to improve it. BFCache restrictions from private/no-store behavior and framework runtime remain visible in raw reports. LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 at p75 require real field data; none is available. Lab TBT is not INP. Web Vitals currently emits local browser events only, with no approved external collector or Search Console access.

Reproduce from repository root:

```powershell
npm install --prefix .local/lighthouse --no-audit --no-fund lighthouse@13.5.0
pnpm build
# In another terminal, from apps/web, with local MongoDB/Mailpit running:
$env:APP_URL='http://localhost:4200'
pnpm exec next start --hostname 127.0.0.1 --port 4200
# Back at repository root, choose an installed Chrome/Edge executable:
$env:CHROME_PATH='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
$env:AUDIT_LABEL='your-new-run'
node scripts/run-lighthouse.mjs
```

The tool directory is ignored and is not an application dependency. Initial `pnpm dlx` failed to resolve a transitive dependency; the isolated npm install succeeded. Next warns that standalone output should normally use its emitted server; this pass intentionally also exercised the requested `next start` path and verified actual responses. The separate standalone smoke remains part of release checks. Preserve old reports when rerunning. [Lighthouse guidance](https://developer.chrome.com/docs/lighthouse/overview/) and [Core Web Vitals measurement guidance](https://web.dev/articles/vitals).
