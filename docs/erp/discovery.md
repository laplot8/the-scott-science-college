# Verified repository discovery

Inspected 20 October 2026, Asia/Karachi. Documentation claims below are separated from inspected implementation and newly executed checks.

## Requirements provenance

| Source                                                                                                 | Availability and use                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ERP Implementation Prompt Pack v1.0, prepared 20 October 2026                                          | Read complete attachment, Prompts 00–17 and reference maps/cases/policy register. Local source: `C:/Users/IT/.codex/attachments/ceeadee8-95c0-4515-853c-3a9bdab3a581/Pasted text.txt`. Fingerprint is recorded in validation. |
| Full ERP Project Documentation, eight pages, 15 October 2026                                           | Owner supplied Downloads path; all eight pages read, rendered and reconciled. Source ID F, sections 01–23.                                                                                                                    |
| Scott College Portal Role Features Summary, three pages                                                | Owner supplied Downloads path; all three pages read, rendered and reconciled. Source ID R.                                                                                                                                    |
| Scott ERP AI Assistant Specification, three pages                                                      | Owner supplied Downloads path; all three pages read, rendered and reconciled. Source ID A, sections 01–09.                                                                                                                    |
| Existing website brief, decisions, continuation records, architecture/branch/workflow/maintenance docs | Read for preservation constraints. Historical website phase completion and approval claims are dated records, not tests rerun in this phase.                                                                                  |

The initial source gap was resolved during this phase when the owner provided all three paths. Originals remain unchanged in `C:/Users/IT/Downloads/`; they are not copied into Git. Extraction and rendered page evidence stay ignored under `.local/erp-discovery/`. These planning requirements specify functionality, not institutional policy approval.

| Source filename                                     | Pages | SHA-256                                                          |
| --------------------------------------------------- | ----- | ---------------------------------------------------------------- |
| Scott College Portal Full Project Documentation.pdf | 8     | 136610cce6d74249dc00d07604c076ab4f51a9e289db2f0232e3d84a54561eb1 |
| Scott College Portal Role Features Summary.pdf      | 3     | 3240c06d503b4c3c6d75b1f6ccc9bc3b4c6fe09c13755ec5a192868177710a20 |
| Scott ERP AI Assistant Specification.pdf            | 3     | c54651ae4b79798e39e79c72d6ddd947fff119e22a338b49a8d6b878284d62e7 |

## Source reconciliation decisions

R p2 and F p3 grant Principal clerk capabilities: map all office actions into explicit Principal grants, preserving independent approval even when Principal is preparer. R p3 uses salary Paid/Unpaid and ticket In Progress; keep those display labels while internal workflow adds approval/payment states and maps `InProgress` to “In Progress.” F p4 describes bonus claim at assignment and F p8 bonus eligibility; F p5 and the pack require verified delivery: assignment creates a pending claim, never an earned/posted bonus. F p4 daily absence idempotency must coexist with configurable lecture attendance; deduplicate guardian alerts by approved school-day policy, not blindly once per lecture.

A p1 requires PDF or Excel reporting: add governed XLSX exports to Prompt 14 alongside PDF/ZIP. A p1 lists teacher marks and principal replacement actions; the pack forbids direct free-text grade/finance mutations. AI may prepare validated review proposals/deep links; marks use the governed marks workflow, and finance requests never post directly. Confirmed principal replacement uses the existing replacement service only after explicit grants/MFA/approval tests. A p2 describes voice or chat; authenticated chat implements the priority journey, while optional voice capture/provider processing needs a separate privacy decision. A p1 mentions Clerk admissions; do not bridge website applications automatically: ERP onboarding is registry scope, and any additional admissions lifecycle requires clarification (P15). F p6 public notices remain website-owned; no cross-app publication bridge is implied.

## Git and remote findings

Initial worktree clean, on `docs/collaboration-workflow` at `f911a5a478876184efe129ac63f888b1924b2ea3`. One worktree. Local preserved `fix/*` branches remain. Configured origin is `https://github.com/umarazamdev/the-scott-science-college.git`; secondary remote `laplot8` is preserved without synchronization.

Read-only authenticated GitHub verification: active login `umarazamdev`; canonical `nameWithOwner` matches, `isPrivate: true`, default branch `main`. `git ls-remote --heads origin` returned:

| Remote branch               | Verified commit                          |
| --------------------------- | ---------------------------------------- |
| main                        | 675a4343c004103d3d7f17a71128eb17e932593d |
| develop                     | 675a4343c004103d3d7f17a71128eb17e932593d |
| feature/website-uiux        | 675a4343c004103d3d7f17a71128eb17e932593d |
| docs/collaboration-workflow | f911a5a478876184efe129ac63f888b1924b2ea3 |

No remote ERP branch existed at inspection. Created local `integration/erp` from verified `develop`, then `feature/erp-blueprint` from it. No fetch/merge/rebase/reset/push, access/protection changes or website branch edits. Prior collaboration docs are three commits ahead of develop; their branch remains intact. A later reviewed synchronization must bring needed collaboration tooling into ERP; this phase does not merge it implicitly. Private protection was historically unavailable; no active enforcement is asserted or reconfigured.

The collaboration branch also contains four website test-harness changes (11 insertions, three deletions across directory, engineering, intake and private-production tests). They remain on that preserved branch; the ERP baseline does not incorporate them. Runtime website source/manifests/lockfile/compose do not differ between those heads. Neither historical branch was moved or rewritten by this phase.

## Application and tooling inventory

| Area             | Inspected code/configuration                                                                                                                                                                                                                                                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Workspace        | Root orchestration; `pnpm-workspace.yaml` includes only `apps/web`. Existing website is already under `apps/web`, not root source. No ERP directory or ERP Git history found.                                                                                                                                                                                      |
| Runtime          | Installed Node 24.18.0 and pnpm 11.25.0; root engines Node >=24.18.0 <25 and pnpm >=11 <12.                                                                                                                                                                                                                                                                        |
| Locked stack     | Next 16.4.0, React/React DOM 19.3.0, TypeScript 6.0.3, Mongoose 9.11.2, Zod 4.6.7, Tailwind 4.3.3, Vitest 5.0.4, Playwright 1.64.1; lockfile present. Installed Next/Mongoose versions match manifests. No upgrade or package installation performed.                                                                                                              |
| Root scripts     | `dev/build/start/typecheck/lint/test/test:integration` filter `@scott/web`; specialized Playwright/workflow/resilience commands also target website. No ERP scripts. Keep defaults unchanged.                                                                                                                                                                      |
| Website backend  | Next Route Handlers, services, repositories, models, central env/validation/errors/logging; no separate Express.                                                                                                                                                                                                                                                   |
| Website identity | `src/lib/auth/session.ts`: opaque `scott_editor` cookie, hashed DB session token, enabled account and credentialVersion checks; WebsiteAdmin/WebsiteEditor and separate inquiry/recruitment/support capability checks. Not ERP credentials or roles.                                                                                                               |
| Portal           | `apps/web/src/app/(site)/portal/page.tsx`: real informational noindex page with Home/Contact links. No ERP login, no chatbot.                                                                                                                                                                                                                                      |
| Routing          | `apps/web/next.config.ts` retains permanent historical redirects (308), standalone build, privacy headers/CSP and isolated review build directories. No modification.                                                                                                                                                                                              |
| DB               | Website `src/lib/db/connection.ts` uses global Mongoose connection and cached website env; ERP must not import it. Private env inspected with keys and safe endpoint metadata only. Local website URI uses loopback 27018 / `scott_local`, without database credentials. Read-only hello probe could not connect; replica-set/transaction support is not verified. |
| Environment      | Website example names APP_URL, MONGODB_URI, SESSION_SECRET, SMTP settings, MEDIA_ROOT, CLAMAV settings, PUBLIC_INDEXING and TRUST_PROXY. Actual secret values were neither printed nor copied. Missing PUBLIC_INDEXING in retained env defaults false in schema.                                                                                                   |
| Compose          | Existing local mongo:8.0 standalone at 27018, Mailpit SMTP1025/UI8025; optional web3000. Separate local staging4400/UI8027. No replica-set/auth setup in website compose. Preserve it and all volumes.                                                                                                                                                             |
| CI               | `.github/workflows/ci.yml` verifies website with read-only permissions, pinned actions and isolated Mongo/Mailpit/browser jobs. No deploy workflow. Initial collaboration branch additionally has PR-target guard; it is not yet in develop.                                                                                                                       |
| Local tools      | Docker not on PATH. Native website Mongo/Mailpit were documented historically; discovery does not claim they are running. No services restarted/stopped or databases seeded.                                                                                                                                                                                       |

## Required future changes

Prompt 01 would add `apps/erp`, its explicit workspace entry, additive `erp:*` root commands, a separate local compose configuration and ERP-only credentials/storage/env. Root lockfile changes need both-app regression. Existing website start/build/test scripts, Docker topology, redirects, portal, studio, media/data and branches stay intact. Independent ERP verification-only CI is added when the application exists, not as a documentation facade.

No ERP domain functionality, authentication or transaction infrastructure exists yet. Prompt 00 documentation is not evidence of implemented permissions, data models or secure isolation.
