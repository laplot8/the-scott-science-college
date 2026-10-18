# Redesign changed-file inventory

Manually tracked maintenance files; the checkout began with untracked project files, so Git cannot provide a reliable change baseline. Shared CSS/layout changes affect every route listed in the validation report, even where the route file is untouched. No model/service/authentication repository, secret or source photograph was changed.

## Source, tests and documentation

- [package.json](../package.json)
- [README.md](../README.md)
- [MEMORY.md](../MEMORY.md)
- [MASTER_CHAT_HANDOFF.md](../MASTER_CHAT_HANDOFF.md)
- [CONTINUATION_RULES.md](../CONTINUATION_RULES.md)
- [START_NEXT_CHAT.md](../START_NEXT_CHAT.md)
- [PROJECT_BRIEF.md](../PROJECT_BRIEF.md)
- [docs/DECISIONS.md](../docs/DECISIONS.md)
- [docs/RELEASE_CANDIDATE.md](../docs/RELEASE_CANDIDATE.md)
- [docs/DESIGN_SYSTEM.md](../docs/DESIGN_SYSTEM.md)
- [docs/SOURCE_MIGRATION_FILES.md](../docs/SOURCE_MIGRATION_FILES.md)
- [docs/REDESIGN_AUDIT.md](../docs/REDESIGN_AUDIT.md)
- [docs/REDESIGN_VALIDATION.md](../docs/REDESIGN_VALIDATION.md)
- [docs/REDESIGN_FILES.md](../docs/REDESIGN_FILES.md)
- [apps/web/next.config.ts](../apps/web/next.config.ts)
- [apps/web/src/app/layout.tsx](../apps/web/src/app/layout.tsx)
- [apps/web/src/app/refinements.css](../apps/web/src/app/refinements.css)
- [apps/web/src/app/(site)/page.tsx](<../apps/web/src/app/(site)/page.tsx>)
- [apps/web/src/app/(site)/about/page.tsx](<../apps/web/src/app/(site)/about/page.tsx>)
- [apps/web/src/app/(site)/news/page.tsx](<../apps/web/src/app/(site)/news/page.tsx>)
- [apps/web/src/app/(site)/gallery/page.tsx](<../apps/web/src/app/(site)/gallery/page.tsx>)
- [apps/web/src/app/(site)/admissions/page.tsx](<../apps/web/src/app/(site)/admissions/page.tsx>)
- [apps/web/src/app/(site)/faq/page.tsx](<../apps/web/src/app/(site)/faq/page.tsx>)
- [apps/web/src/app/(site)/report-a-problem/page.tsx](<../apps/web/src/app/(site)/report-a-problem/page.tsx>)
- [apps/web/src/app/(site)/report-a-problem/follow-up/page.tsx](<../apps/web/src/app/(site)/report-a-problem/follow-up/page.tsx>)
- [apps/web/src/app/(editor)/studio/page.tsx](<../apps/web/src/app/(editor)/studio/page.tsx>)
- [apps/web/src/app/(editor)/studio/layout.tsx](<../apps/web/src/app/(editor)/studio/layout.tsx>)
- [apps/web/src/components/layout/header.tsx](../apps/web/src/components/layout/header.tsx)
- [apps/web/src/components/layout/site-motion.tsx](../apps/web/src/components/layout/site-motion.tsx)
- [apps/web/src/components/layout/back-to-top.tsx](../apps/web/src/components/layout/back-to-top.tsx)
- [apps/web/src/components/layout/studio-navigation.tsx](../apps/web/src/components/layout/studio-navigation.tsx)
- [apps/web/src/components/sections/gallery-grid.tsx](../apps/web/src/components/sections/gallery-grid.tsx)
- [apps/web/src/components/sections/studio-tools.tsx](../apps/web/src/components/sections/studio-tools.tsx)
- [apps/web/src/components/sections/leadership-profile.tsx](../apps/web/src/components/sections/leadership-profile.tsx)
- [apps/web/src/components/ui/page-intro.tsx](../apps/web/src/components/ui/page-intro.tsx)
- [apps/web/src/components/ui/interactive.tsx](../apps/web/src/components/ui/interactive.tsx)
- [apps/web/src/components/ui/dialog-focus.ts](../apps/web/src/components/ui/dialog-focus.ts)
- [apps/web/playwright.redesign.config.ts](../apps/web/playwright.redesign.config.ts)
- [apps/web/playwright.redesign-workflows.config.ts](../apps/web/playwright.redesign-workflows.config.ts)
- [apps/web/tests/redesign-e2e/visual.spec.ts](../apps/web/tests/redesign-e2e/visual.spec.ts)
- [apps/web/tests/redesign-e2e/interactions.spec.ts](../apps/web/tests/redesign-e2e/interactions.spec.ts)
- [apps/web/tests/redesign-e2e/global-setup.ts](../apps/web/tests/redesign-e2e/global-setup.ts)
- [apps/web/tests/unit/home-recovery.test.tsx](../apps/web/tests/unit/home-recovery.test.tsx)
- [apps/web/tests/unit/gallery-recovery.test.tsx](../apps/web/tests/unit/gallery-recovery.test.tsx)
- [apps/web/tests/unit/dialog-focus.test.tsx](../apps/web/tests/unit/dialog-focus.test.tsx)
- [apps/web/tests/contact-programs-e2e/contact-programs.spec.ts](../apps/web/tests/contact-programs-e2e/contact-programs.spec.ts)
- [apps/web/tests/directory-e2e/directory.spec.ts](../apps/web/tests/directory-e2e/directory.spec.ts)
- [apps/web/scripts/audit-redesign.ts](../apps/web/scripts/audit-redesign.ts)
- [scripts/finalize-redesign.mjs](../scripts/finalize-redesign.mjs)
- [scripts/run-redesign-workflows.mjs](../scripts/run-redesign-workflows.mjs)
- [scripts/record-redesign-files.mjs](../scripts/record-redesign-files.mjs)

## Removed public streaming boundaries

- apps/web/src/app/(site)/loading.tsx
- apps/web/src/app/(site)/news/loading.tsx

Removed redundant PageLoading exports to preserve complete no-JavaScript server navigation. Shared skeleton primitives and editorial loading remain.

## Generated and evidence files

- `docs/evidence/redesign/`: baseline/final PNGs, JSON results, workflow logs, performance reports, screenshot hashes and comparison sheets; see SCREENSHOTS.md and screenshot-index.json.
- `docs/evidence/phase-19/REDESIGN_PROVENANCE.md`, phase-20, phase-21 and phase-22 equivalents: historical PNG provenance notice. Exact refreshed paths/hashes are in redesign/website-first-run/refreshed-captures.json.
- `apps/web/next-env.d.ts`: Next-generated build/dev type reference when refreshed; no custom behavior.
- Ignored `.local/` contains test logs/runtime output; retained databases, media and private environment are excluded from this file inventory.

Content hashes for authored files (excluding this inventory and its hash file) are in `evidence/redesign/file-hashes.json`.
