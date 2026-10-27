# Website + ERP presentation reconstruction

27 October 2026. **Reconstructed candidate for explicitly authorized review-only Draft PR; not an authenticated runtime, release or production-ready integration.** The original recovery task prohibited Git publication. The owner subsequently authorized explicit-path staging, a feature-branch commit/push and a Draft PR after fresh source-safety/static gates. No ready-for-review transition, merge or deployment is authorized.

## Recovery finding

The temporary integration clone and guest VM are absent after the restart. No authentic copy of the old 44-file integration candidate or its complete inventory was located. This is a fresh reconstruction from surviving website presentation source, not restoration of that candidate. Earlier integration test results do not validate this new source tree.

Read-only recovery checks covered the original website, the retained ERP review repository and its `snapshots/erp-uiux`, `snapshots/integration-erp`, `review-evidence` and `docs` directories, the project references directory and Downloads. The existing main, integration-erp and feature-erp-uiux ZIPs are historical branch references, not a website-integration backup; none was extracted. The original repository has one worktree and no stash; the ERP review repository also has one worktree and no stash. Its Git object database has no unreachable objects. The original repository has 255 unreachable trees and 76 blobs, no unreachable commit, and no tree containing the integration helper or integration planning documents. These were inspected as tree paths only; private deleted blob contents were not exported.

Time Machine reported no available backup and no local snapshots. The accessible APFS snapshot was an OS-update system snapshot. A separate Data-volume snapshot query was unavailable through DiskManagement in this session; recovery from an external/unmounted backup is not ruled out. No snapshot mount, restoration, destructive recovery or recovery-software installation occurred.

## Source and identity

Authenticated Git access works. The new permanent clone uses branch `feature/website-erp-uiux-integration` at ERP baseline `61848e10ca39deea91fdacfb6c778eb4fced0247` (`origin/feature/erp-local-demo`). The existing dashboard correction `4aea83e3b8bf44d80dc8ec794876e7943c4c69c2` is an ancestor. Remote UI/UX is `f1fa12bd80d948e574b3a0a79606892cbe4adbd2`; integration/erp is `e5bb73bd85f767522e4dbef8af8abf15750e882f`. No remote integration branch exists. The configured Git credential helper confirmed the named repository remains private and not archived; credentials were retained only in memory.

The original website survived. All 655 nonignored source files, original Git HEAD and full dirty status match this task's initial hashes/status. Retained WiredTiger storage is present and was not connected to or modified. The historical 111-record count is **not a fresh recount**. No database was initialized, restored, repaired, seeded or reset. No protected service was restarted. Receipt bytes were not imported.

## Presentation candidate

The imported work covers Home V3 and its opt-in three-image autoplay, single-page Academics V4, Gallery, admissions availability/guidance, premium buttons, typography/fonts and licenses, compact footer and Hantalyze symbol. Photographs continue through existing approved media routes. No college photograph or face was generated or changed.

About is reconstructed on the baseline's `getPublicAbout()` and `data.profiles`; Faculty uses unchanged `facultyHub(query)`. Only card variants, heading hierarchy and existing CTA appearance are applied. No signed-local people reader, proof module, private record payload, verification date or publication bypass was imported. An optional host-specific portrait-export branch was removed from the imported component test; its remaining cases use explicitly synthetic names, qualifications and IDs. Eligible public selectors and publication/media authorization repositories remain byte-identical to the ERP baseline.

The exact original Hantalyze PNG has SHA-256 `cf3592ca9a954f0695da5328d83e15a40eb7c6e9daad6150e57cf010a40dfd45` (1254×1254, 850172 bytes). Its manifest and exact-byte unit test record the owner's explicit permission for local footer use and sharing in the named **private** repository only. No unrelated public-distribution rights or institutional public approval is inferred. The destination remains `https://hantalyze.com`.

## Portal boundary

The baseline's real authentication page is `/sign-in`; its configuration permits only `https://127.0.0.2:3443` and `https://127.0.0.2:3444`. The optional website `ERP_PORTAL_ORIGIN` accepts those exact strings only. When absent, `/portal` retains its honest development-status page. When set, it temporarily redirects to the literal `/sign-in` destination; query parameters do not control the destination. Credentials, appended paths, query/fragment suffixes, other hosts and HTTP fail closed. Header Portal links do not prefetch.

There is no shared session, credential transfer, MFA bypass or authorization proxy. No production Portal origin is invented. ERP source, authentication, provisioning scripts, database guard and financial controls are unchanged. The earlier 14-file test-port proposal was not applied. Runtime route/origin behavior remains unverified until isolated ERP services are independently approved and operational.

## Recovery-phase checks (see final Draft review below)

| Check                                                               | Actual result                                                                |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Project-local Node / pinned pnpm                                    | Node 24.22.1 / pnpm 11.25.0                                                  |
| New empty dependency-directory install                              | Frozen lockfile passed, 462 platform packages; graph and manifests unchanged |
| Website full unit suite                                             | 179/179 passed, 41 files                                                     |
| ERP full unit suite                                                 | 52/52 passed, 14 files                                                       |
| Website and ERP Next type generation / TypeScript                   | Passed both                                                                  |
| Website and ERP ESLint, zero warnings                               | Passed both                                                                  |
| Approved college media / placeholder integrity                      | Passed, existing 34 assets preserved                                         |
| Dependency exception-policy tests                                   | 9/9 passed                                                                   |
| CI configuration validator                                          | Passed; hosted CI was not run                                                |
| Repository content audit                                            | Passed, 905 files at that checkpoint, 0 failures                             |
| Candidate formatting                                                | Checked separately against the exact candidate                               |
| Full repository formatting                                          | FAILED on five unchanged baseline ERP files below                            |
| Database integration, ERP MFA/role browsers, website browsers       | NOT RUN: no authorized isolated services available                           |
| Production builds, standalone/artifact and visual screenshot checks | NOT RUN in this recovery phase; no earlier results carried forward           |

Initial unit attempts lacked required configuration and failed. Fresh retries used only synthetic in-memory signing/configuration values, not retained environments. An inherited network guard blocked connections except scanner-test sockets bound by that same process to an ephemeral loopback port; protected ports and all database access remained denied. The existing scanner framing/detection/failure assertions were retained. No fixture provisioner, migration or permitted seed path was run. The synthetic ERP URI exists only to satisfy the unchanged configuration validator and cannot connect through the guard.

Full Prettier identified these unchanged ERP-baseline files: `apps/erp/tests/integration/security-faults.test.ts`, `docs/erp/designer-handoff.md`, `docs/erp/performance-baseline.md`, `docs/erp/security-audit.md`, `docs/erp/security-surface.json`. They were deliberately not reformatted during this presentation reconstruction. Full-repository formatting is not represented as passing.

Imported browser tests now target only the proposed isolated guest website port 4640, never the protected host preview. Footer consistency uses About rather than the now-independent ERP Portal. Portal routing/reflow checks and ordinary-public empty-roster checks are added. Synthetic component cases cover people cards without publishing a roster. The browser config refuses this Mac; its explicit Linux opt-in is a launch safeguard, **not proof of VM/database isolation or permission to run fixture writers**. The browser suite remains pending. Existing historical workflow tests may need current single-page Academics and Gallery-selector maintenance after isolated runtime provisioning; no test is claimed passed or silently skipped.

## Exact fresh candidate inventory

This inventory replaces any remembered 44/119/128-file list. It includes 59 maintained paths, excludes every local recovery artifact and is not a staging approval. Full source SHA-256 records and a source-only recovery archive are retained in ignored `.local/recovery-2026-10-27/`.

| Path                                                            | Scope                                                                    |
| --------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `apps/web/.env.example`                                         | Reconstructed integration / ordinary public selectors                    |
| `apps/web/playwright.website-integration.config.ts`             | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/public/brand/hantalyze-symbol.png`                    | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/(articles)/gallery/[slug]/page.tsx`           | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/(site)/about/page.tsx`                        | Reconstructed integration / ordinary public selectors                    |
| `apps/web/src/app/(site)/academics/page.tsx`                    | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/(site)/admissions/page.tsx`                   | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/(site)/gallery/page.tsx`                      | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/(site)/page.tsx`                              | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/(site)/portal/page.tsx`                       | Reconstructed integration / ordinary public selectors                    |
| `apps/web/src/app/fonts/FONT-NOTICES.txt`                       | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/fonts/SourceSans3-OFL.txt`                    | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/fonts/SourceSerif4-OFL.txt`                   | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/fonts/source-sans-3-normal.woff2`             | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/fonts/source-serif-4-italic.woff2`            | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/fonts/source-serif-4-normal.woff2`            | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/gallery-presentation.css`                     | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/home-presentation.css`                        | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/layout.tsx`                                   | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/people-presentation.css`                      | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/public-interactions.css`                      | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/public-premium.css`                           | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/refinements.css`                              | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/app/site.css`                                     | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/components/layout/footer.tsx`                     | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/components/layout/header.tsx`                     | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/components/layout/site-motion.tsx`                | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/components/sections/admissions-actions.tsx`       | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/components/sections/campus-carousel.tsx`          | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/components/sections/gallery-grid.tsx`             | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/components/sections/leadership-profile.tsx`       | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/components/sections/public-directory.tsx`         | Reconstructed integration / ordinary public selectors                    |
| `apps/web/src/components/sections/reactive-collection.tsx`      | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/components/ui/button.tsx`                         | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/components/ui/primitives.tsx`                     | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/src/lib/env.ts`                                       | Reconstructed integration / ordinary public selectors                    |
| `apps/web/src/lib/portal.ts`                                    | Reconstructed integration / ordinary public selectors                    |
| `apps/web/tests/interaction-e2e/academics-presentation.spec.ts` | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/interaction-e2e/buttons.spec.ts`                | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/interaction-e2e/footer-presentation.spec.ts`    | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/interaction-e2e/gallery-presentation.spec.ts`   | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/interaction-e2e/home-slideshow.spec.ts`         | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/interaction-e2e/portal-integration.spec.ts`     | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/interaction-e2e/premium-v3.spec.ts`             | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/interaction-e2e/public-privacy.spec.ts`         | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/unit/academics-presentation.test.tsx`           | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/unit/admissions-actions.test.tsx`               | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/unit/button-interactions.test.tsx`              | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/unit/campus-carousel.test.tsx`                  | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/unit/footer-credit.test.tsx`                    | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/unit/gallery-presentation.test.tsx`             | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/unit/gallery-recovery.test.tsx`                 | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/unit/leadership-profile.test.tsx`               | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/unit/portal-entrypoint.test.ts`                 | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/unit/premium-home.test.tsx`                     | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/unit/reactive-collection.test.tsx`              | Presentation, assets, portable test adaptation or recovery documentation |
| `apps/web/tests/unit/site-motion.test.tsx`                      | Presentation, assets, portable test adaptation or recovery documentation |
| `content/brand-assets.json`                                     | Presentation, assets, portable test adaptation or recovery documentation |
| `docs/WEBSITE_ERP_RECONSTRUCTION.md`                            | Presentation, assets, portable test adaptation or recovery documentation |

## Exclusions and preservation

No original `.env`, MongoDB files, credentials, private maintenance receipt, host-bound people modules/tests, signed payloads, operational evidence, screenshots, runtime binaries or VM disk were copied into application source. Recovery evidence and the source archive are ignored and private. A focused candidate-content scan compared actual private receipt bytes/signature strings in memory, with no matches; no bytes were printed or exported. Candidate operator-path and host-bound-reader checks also found no matches. Repository auditing is not a formal independent security review or Gitleaks certification.

All baseline dependency manifests, lockfile, workspace policy, runtime declarations and ERP source/scripts are unchanged. The ERP baseline's Next.js/eslint-config-next 16.4.3 and Nodemailer 10.1.4 are retained; the original website remains on its own approved 16.4.1 graph. No installation touched an existing dependency directory. No ports 3000, 4600, 4602 or 27028 were adopted, stopped, restarted or written to. No existing ERP review file was modified.

## Next controlled continuation

1. Review this fresh inventory and reconstruction. Keep both working trees and the ignored source archive persistent; do not rely on temporary directories.
2. Independently provision/verify an authorized VM or container. Do not automatically recreate the missing guest or install privileged Mac infrastructure. Keep guest ERP's unchanged internal MongoDB address/replica set/auth, Mailpit and TLS, with no host protected-port forwarding or real-data/receipt import. Prove the guest cannot access the retained website database before any synthetic writer.
3. Prepare a separately reviewed genuine-source website fixture with all people private and synthetic ERP accounts. Run both production builds, artifact privacy checks, integration and security suites, ERP MFA/role browsers, Home/Academics/Gallery/Footer/Portal browsers, responsive and accessibility checks. Measure screenshot results afresh; preserve all real assertions and limits. Review any obsolete historical test against the approved current product behavior rather than weakening it.
4. Resolve the five baseline formatting findings through a separately scoped continuation and complete content/secret scanning, exact source inventory review and required CI checks.
5. Recheck private remote status and branch tips. Intended future comparison is `feature/website-erp-uiux-integration` → `feature/erp-local-demo`. The subsequent owner continuation authorizes a **review-only Draft PR** after source-safety/static gates. Runtime/browser/CI gaps remain merge blockers. No ready-for-review transition, merge or deployment is approved.

Rollback of this reconstruction requires no original-project operation: leave the persistent clone and source archive intact for review. Do not reset, clean or overwrite either checkout or restore any database.

## Final Draft PR source review and build verification

27 October 2026. The 59-path inventory and all 907 members of the original source-only recovery archive were verified byte for byte before this continuation. The archive remains unchanged. Subsequent maintained edits are this report, the existing font-notice reference correcting a dangling local report link, and removal of one upstream trailing space in each of the two OFL notices. Every license word, copyright/reserved-name notice, font binary, application source and assertion remains unchanged. The existing repository text policy canonicalizes the Sans OFL notice from CRLF to LF in Git; this is explicitly verified as line-ending-only normalization, with no license-content change.

Fresh checks for this Draft PR continuation:

| Gate                                                                   | Actual result                                                                                                                    |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Website complete unit suite                                            | 179/179 passed, 41 files                                                                                                         |
| ERP complete unit suite                                                | 52/52 passed, 14 files                                                                                                           |
| Both application types and ESLint                                      | Passed, no warnings                                                                                                              |
| Candidate-specific Prettier                                            | Passed; five full-repository baseline findings remain below                                                                      |
| Approved media / repository integrity / CI configuration               | Passed; no dependency or permission changes                                                                                      |
| Dependency exception-policy suite                                      | 9/9 passed                                                                                                                       |
| Fresh dependency audit                                                 | Zero vulnerabilities at every severity, zero exceptions, zero blocked findings                                                   |
| Website native production build                                        | Node 24.22.1, Next.js 16.4.3 Turbopack, exit 0; 37 build-time generation entries completed                                       |
| ERP native production build                                            | Node 24.22.1, Next.js 16.4.3 Turbopack, exit 0; 5 build-time generation entries completed                                        |
| Native standalone Sharp                                                | Existing script resized synthetic 200×100 PNG to 32×16 WebP successfully                                                         |
| Build-artifact privacy                                                 | Website standalone 2,940 files and ERP standard build 746 files scanned; no private-file or generated synthetic-secret matches   |
| Gitleaks 8.30.1                                                        | Official Darwin ARM64 release checksum verified; source export, Git history and complete proposed diff passed with zero findings |
| Database / authentication / MFA / role browser / website visual suites | NOT RUN; isolated runtime remains unavailable                                                                                    |
| Hosted CI                                                              | Pending after publication; not represented as passed                                                                             |

Both native builds used newly generated synthetic configuration and inherited socket guards. Denial preflights covered the protected database and website ports before compilation; no fixture, migration, database writer or application server ran. ERP still enforces its original database/origin/session boundaries; the build guard is a test-process safeguard, not an ERP guard bypass. No private local receipt or retained environment was used.

The ERP baseline has no standalone output configuration. Its standard `.next` artifact was scanned as such; no ERP standalone build is claimed. The website's actual standalone output and native image runtime were separately checked. Dynamic/database-backed page behavior, populated 12-program geometry, the slideshow in browsers and real local Portal redirects/MFA are unverified despite successful compilation.

Full-repository Prettier still fails only on the five unchanged baseline files listed above. Existing CI declarations also retain Node 24.18.0 while this local verification used the owner-approved 24.22.1. Neither was silently changed. Website CI may remain red at the known formatting gate. The ERP workflow's path filter does not automatically select this website-only diff; its complete CI/runtime/security suites still need explicit verification before readiness. The unchanged PR-routing script permits the intended website feature branch to target `feature/erp-local-demo`; the existing rules for ERP-feature promotion remain intact.

Before ready-for-review or merge: Umar must review the exact reconstructed source and local-only Portal origin design; provision and prove safe guest/database isolation; run ERP sign-in/MFA/role/security and website responsive/accessibility/visual suites using reviewed synthetic fixtures; resolve baseline formatting through a scoped change; align/review CI runtime expectations and obtain actual required hosted CI results. No public deployment or production readiness is asserted. The original website's separate security-publication remediation is neither applied nor approved by this Draft PR.

### Font distribution provenance

These are the existing unmodified, owner-approved Adobe variable Latin distributions, used at CSS weights 400–700. Original Source Serif 4 and Source Sans 3 OFL notices and embedded copyright records are retained beside the fonts. The notice now points to this portable evidence instead of a missing local report. No font bytes, license terms or reserved names were modified.

| File                          | Distribution URL                                                                                                                         | Bytes  | SHA-256                                                            |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------ |
| `source-sans-3-normal.woff2`  | [Google Fonts distribution](https://fonts.gstatic.com/s/sourcesans3/v20/nwpStKy2OAdR1K-IwhWudF-R3w8aZejf5Hc.woff2)                       | 28,804 | `587435ca9d90732b8c1ce4958222c6ad3ade2b875500188e1d318efbcb61f4c5` |
| `source-serif-4-italic.woff2` | [Google Fonts distribution](https://fonts.gstatic.com/s/sourceserif4/v15/vEFH2_tTDB4M7-auWDN0ahZJW1ge6NmXpVAHV83Bfb_US0r6aX2SzxEj.woff2) | 51,720 | `4dbf6638832394945c054a76dee4f9ced221d1c52a4ce6a29ecc4195232f966b` |
| `source-serif-4-normal.woff2` | [Google Fonts distribution](https://fonts.gstatic.com/s/sourceserif4/v15/vEFF2_tTDB4M7-auWDN0ahZJW3IX2ih5nk3AucvUHf6kDXr4Y3qwzQ.woff2)   | 50,952 | `8e38e3fbd74dea20aabe0831ffef04c9f30bf6fc5b99b7a2649be0dd8c6d859c` |

Upstream rights references: [Adobe Source Serif](https://github.com/adobe-fonts/source-serif), [Adobe Source Sans](https://github.com/adobe-fonts/source-sans). These distribution URLs are retained provenance from the original font acquisition; this continuation verified local byte hashes and did not replace or redownload the fonts.
