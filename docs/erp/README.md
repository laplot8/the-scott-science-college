21 October 2026 ERP11/12 completed locally: Phase11 committed bfebad7 on feature/erp-dashboards; Phase12 verified on stacked feature/erp-ai-read. Read docs/erp/prompt-11-validation.md, prompt-12-validation.md, private-assistant.md and phase-12-files.md. Final12:49unit/169DB; browser48 passed in the full sweep and the one corrected success-message assertion passed in a fresh focused run, verifying all49 identities. Strict types/lint/31-route build pass; external AI remains disabled, local deterministic demo is explicit. Additive metadata migration11 is append-only; no prompts/transcripts retained. Retained scheduling catalogs now use real cursor pages; source permissions and history remain protected. Stop before13 without its prompt and separate authorization. No push/PR/merge, production, real imports, external AI/messages, live policy approval or protected/website branch edits. Older progress/stop pointers are historical.
21 October 2026 ERP11/12 batch authorized: owner supplied both prompts and requested continuation. Execute verified Phase 11 on feature/erp-dashboards, commit before Phase 12 on a new stacked ERP feature. Read docs/erp/phase-11-12-plan.md, dashboard-implementation.md and prompt-11-validation.md. Historical stop-before-11 pointers are superseded for this batch only. No13, push/PR/merge, production, real imports, external AI processing/messages or stable/integration/website branch edits. Synthetic local settings do not approve institutional policies.

# ERP architecture and local phase reports

Latest09/10 completion,21 October2026: fee09 checkpoint2ce5004 and payroll/replacement/Khata10 are implemented and verified on separate stacked local branches. [Phase09 report](prompt-09-validation.md), [Phase10 report](prompt-10-validation.md) and their exact file inventories are authoritative;46unit/148DB/39browser plus final focused chronology checks pass. Live financial/HR rules, scanner/provider, scale/UAT and production remain gated. Stop before11; no push/PR/merge or website/stable/integration edits. Older pending/in-progress statements are historical.

21 October2026 Phase09 committed2ce5004 on feature/erp-fees. Authorized10 is on stacked feature/erp-payroll with [payroll/Khata report](prompt-10-validation.md), [source accounting/permissions](payroll-accounting.md) and [exact files](phase-10-files.md). Owner continuation covers completion of09/10 only. Stop before11; no production, real policy/data/import, external-send, push/PR/merge or stable/website branch edits. Current reports supersede earlier pending09 pointers.

21 October2026 authorized09/10 batch: owner explicitly confirmed “yes continue” after supplying both prompts. Phase09 fee accounting checkpoint on feature/erp-fees; [actual report](prompt-09-validation.md), [accounting basis](fee-accounting.md), [files](phase-09-files.md) and [batch plan](phase-09-10-plan.md). Continue10 only after verified09 commit; no11, live financial policy, real imports, external sends or remote merge/publication. Older stop pointers are historical.

Latest completion,21 October2026:07 committed2b241ae and08 passes on feature/erp-communications. [Prompt07 report](prompt-07-validation.md), [assessment design](assessment-implementation.md), [Prompt08 report](prompt-08-validation.md), [communications design](communications-implementation.md) and [Phase08 files](phase-08-files.md) are current evidence. Authorized07/08 batch is complete locally; stop before09 until its prompt and separate owner authorization. Older progress pointers below are historical. No production, remote publication, live policy, import or external-send authority follows.

Current07/08 batch,21 October2026: owner supplied both files and requested continuation. [Assessment07 report](prompt-07-validation.md) and [implemented boundaries](assessment-implementation.md) record the first validated checkpoint; proceed to authorized08 after its commit. No09 or institutional/live/production approval follows. Older phase stop pointers are historical.

Latest completion,21 October2026:05 committed fdf3815;06 implementation and actual acceptance evidence are in [Prompt06 report](prompt-06-validation.md), [learning design](learning-implementation.md) and [changed files](phase-06-files.md). Both authorized phases pass locally on stacked ERP feature branches. No07, integration/remote publication, live institutional approval or production work follows. Older progress/stop pointers below are historical.

Latest05/06 batch: owner supplied both prompts and asked to continue. [Prompt05 attendance report](prompt-05-validation.md) and [implemented boundaries](attendance-implementation.md) record actual completion; proceed to authorized06 after scoped commit. No07, live-policy or production approval follows. Earlier completed03/04 stop pointers below are historical.

Current completion: [Prompt03 registry](prompt-03-validation.md) committed8376269; [Prompt04 scheduling](prompt-04-validation.md) completed on stacked feature/erp-scheduling. Read [registry implementation](registry-implementation.md), [scheduling design](scheduling-design.md), exact phase inventories and [local operation](../../apps/erp/README.md). Owner's03/04 continuation is satisfied;05–17 remain planned. No live policy, remote publication, merge or production approval follows. Earlier progress/stop pointers below are historical.

Latest batch: owner supplied03/04 and said “continue.” [Prompt03 registry](prompt-03-validation.md) passed; [registry implementation](registry-implementation.md) describes actual schemas/grants/bounds. Proceed to authorized04 sequentially; no05 authorization, live policy or production approval follows. Earlier01/02 stop pointers below are historical.

Current continuation,20 October2026: owner authorized “complete 01 and 02,” accepting ADR-0001 for local work. [Prompt01 foundation validation](prompt-01-validation.md) and [Prompt02 identity validation](prompt-02-validation.md) passed. Read [implemented identity controls](identity-security.md), [exact changed files](phase-01-02-files.md), [dependency exception approval](dependency-exception-review.md) and [local setup](../../apps/erp/README.md). Current feature/erp-identity stacks on feature/erp-bootstrap; integration/erp remains675a434 pending reviewed integration. No next03, live institutional policy or deployment approval is implied. Original Prompt00 review record below is preserved historically.

20 October 2026 · **Source-reviewed, proposed architecture. No ERP application implemented.**

The owner authorized local ERP discovery separately from the completed public-website phases. Website restrictions remain binding for `apps/web`; this authorization permits planning a separate `apps/erp`. Prompt 01 starts only after owner review of this package. No policy, import, external send, production change, remote publication or merge is approved by this document.

Read in this order:

1. [Discovery and evidence](discovery.md): actual repository state, source fingerprints and reconciliation.
2. [Architecture](architecture.md) and [architectural decisions](adr/0001-local-erp-boundaries.md).
3. [Domain model](domain-model.md), [permission matrix](role-permission-matrix.md), and [state machines and workflows](workflow-state-machines.md).
4. [Policy decisions](open-policy-decisions.md) and [phase backlog and traceability](roadmap.md).
5. [Prompt 00 validation](prompt-00-validation.md) and [changelog](CHANGELOG.md).

## Owner review checkpoint

Approve or amend ADR-0001: retain `apps/web`, add an independently secured `apps/erp`, retain compatible pinned tooling, use a separate authenticated local Mongo replica set and private storage, and introduce a Mongo-backed outbox/worker without Redis initially. Review the proposed local ports and finance/identity boundaries. This is additive workspace work; no website relocation or database migration is proposed.

All three PDFs were subsequently provided by local path, read across all 14 pages and reconciled with the complete pack. Source fingerprints and differences are in discovery; page-level feature mapping is in the roadmap. Institutional rules remain unapproved. Prompt 00 is a reviewable planning deliverable; owner architecture review is the next gate before Prompt 01.

Local branches: `feature/erp-blueprint` targets `integration/erp`; both originate at verified `develop` commit `675a4343c004103d3d7f17a71128eb17e932593d`. Neither branch is published. The existing collaboration documentation commits remain on their own branch awaiting reviewed integration; they were not silently merged into the ERP baseline.
