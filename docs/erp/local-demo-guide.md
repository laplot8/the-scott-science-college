# Private local demonstration

25 October 2026. Use only synthetic records on the owner's local machine. No real data import, external AI/provider/message, production deployment, tag, push or merge is authorized. [Feature coverage/gaps](acceptance-matrix.md), [actual verification](prompt-17-validation.md), [live gates](live-approval-checklist.md).

## Prerequisites and fresh checkout

Use Node24.18.x, pnpm11.25.0, compatible local MongoDB8.3 replica-set binary, Mailpit, OpenSSL and Edge/Chromium for PDF rendering. Versions are pinned in the lockfile; install with `pnpm install --frozen-lockfile`. CI installs Playwright Chromium before DB tests. The bundled Python/pdfplumber/Poppler are QA dependencies, not runtime requirements. Never use a security-build bypass. Docker was not available on this host; tested native operation is documented in apps/erp/README.md and the foundation report.

For a genuinely new checkout on a free local host:

```powershell
git clone <owner-approved-private-repository-url> Scott-ERP-review
Set-Location Scott-ERP-review
git switch <exact-reviewed-ERP-feature-or-integration-ref>
pnpm install --frozen-lockfile
pnpm erp:setup
pnpm erp:db:check
pnpm --filter @scott/erp bootstrap
$env:ERP_DEMO_SEED_CONFIRM = 'synthetic-demo-v1'
pnpm --filter @scott/erp demo:seed
Remove-Item Env:ERP_DEMO_SEED_CONFIRM
pnpm erp:build
pnpm erp:start
```

The angle-bracket arguments require an explicitly reviewed ref/URL; no unpushed local feature exists on GitHub automatically. `erp:setup` provisions new local-only authenticated services and ignored restricted environment/state/TLS files, adds migrations and preserves existing passwords/history. `bootstrap` is **only for a new empty environment**, not a continuation/recovery step. Existing operators use retained infrastructure and migrate additively. Do not copy production/website credentials or edit a database URI to point at another app.

Setup on a second checkout must refuse an occupied27028/1035/8035 without its matching retained private state. Do not adopt an unknown service or kill it. The clean-workspace verification used a fresh isolated test namespace on the known native service; it did not run a second competing default provisioner or copy source records. See actual limits in the verification report. A new host still needs the binaries/cache/network and approved Git access; this is not an air-gapped installation distribution.

## Origins and services

| Application       | Browser / backend                                                      | Database / credentials                                                      | Mail / files                                         |
| ----------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------- |
| Website           | http://127.0.0.1:3000 (`pnpm dev`), existing public `/portal`          | Existing website27018; website environment only                             | Existing1025/8025; website file root                 |
| ERP demo          | https://127.0.0.2:3443 (`pnpm erp:start` or erp:dev);3100 rejects HTTP | scott_erp_demo27028; per-collection ERP runtime, separate migrator/operator | Local1035/8035; apps/erp/.local/private-files        |
| ERP browser tests | https://127.0.0.2:3444;3101 rejects HTTP                               | scott_erp_test_e2e; isolated identity tests use scott_erp_test_identity     | Same loopback-only sink, separate test records/files |

The ERP TLS certificate is local/self-signed and expires; use only its explicit local browser exception or specific CA in QA, never disable system TLS verification. Origins/IPs, opaque secure cookies, auth and DB privileges are independent. Workers start with the ERP server. Occupied ports fail explicitly. Do not run dev/start simultaneously on the same ERP origin. Website infrastructure startup/recovery follows docs/LOCAL_OPERATIONS.md, preserving its existing data; never use ERP setup to convert website MongoDB.

## Seed and credentials

The version1 seed requires DEMO + exact scott_erp_demo + CLI flag supplied by demo:seed + the explicit confirmation environment variable. Non-synthetic registry rows cause refusal. Identity creation is an audited local operator operation; business records use existing authorized transactional services and ordinary role/MFA sessions. No password reset, history deletion, financial self-approval or policy override occurs. Partial failures retain writes and can be retried with stable operation keys. Stop other seed operators; this is not a distributed concurrent provisioning tool.

The private packet is root `.local/erp/demo-v1-credentials.json`, ignored by Git and restricted to the local owner/System on Windows. Open it locally; do not paste it into chat, screenshots, tickets, PRs or logs. It contains eight generated passwords and the three privileged demo TOTP enrollment secrets. Import each privileged account's secret into a private authenticator; normal login still requires its current code. No shared default password or MFA bypass exists. Initial bootstrap login remains in its own protected file and is untouched.

Accounts: `demo-v1-student-a@demo.scott.test`, student-b, teacher-a, teacher-b, clerk, principal, reviewer and staff use the same domain/name pattern. Principal and reviewer are separate Principal identities; Clerk also requires MFA. All names/codes are explicitly Synthetic/DEMO-V1. Stable domain data, random private passwords and runtime-generated event/snapshot IDs are intentional. Repeating a completed seed verifies credentials and preserves domain data/passwords; a missing packet for existing demo IDs refuses instead of rotating passwords.

Dataset anchor: **25 October2026**, explicitly synthetic teaching day; academic range1January2026 through exclusive1January2027. Two sections/subjects, two Students, two verified eligible Teachers and one limited Staff record. StudentA/TeacherA = SectionA/English; StudentB/TeacherB = SectionB/Math. A has Present attendance, published English diary and independently published **Scored0/100**. B has no recorded result. There is no invented grade. The Clerk's100000paisa fee-plan proposal remains **Pending**, no charges/payments or auto financial approval. Payroll/expenses/support/notice empty states are truthful; the seed does not fabricate a comprehensive institutional history.

Existing compatible synthetic academic year can be reused. Unrelated active/published timetable conflicts fail instead of being replaced. Role grants/effective dates expire with the synthetic2026window; do not turn a future expired demo into live access by extending grants silently. A new dated dataset/version needs a reviewed change. The immutable completed manifest is in idempotency receipts; its private local mirror contains record IDs. Never edit it to manufacture evidence.

## Walkthroughs

1. **StudentA:** sign in → dashboard dates2026-10-25 → own Present count1 → Attendance for own record → Assessments for Scored0/100 and synthetic remark → Diary for English item → Fees for no charges, not a paid certificate → Reports empty until independent release. StudentB sees own SectionB and no published result; peer profile/fee/report IDs are denied.
2. **TeacherA:** own dated timetable/assigned English roster → published diary/marks → Reports: select SectionA **and English**, StudentA, anchor date, StudentPTM → request → wait Completed while signed in → download with expiring single-use grant. No guardian contact/salary appears. TeacherB cannot read SectionA/English. Logging out/revocation before worker dispatch deliberately prevents release of an owner-bound job.
3. **Clerk:** registry onboarding and fee workspace → locate Synthetic Demo tuition proposal Pending → self-review denied. For an additional **manual synthetic** money demonstration, a different Principal must review first, then Clerk explicitly charges/records a payment with native confirmation and a new reference. This changes the seed scenario: do not expect the untouched Pending assertion to pass afterwards. No real funds/automatic bank operation occurs. Payroll preparation likewise requires separately verified approved synthetic sources.
4. **Principal/reviewer:** sign in/MFA → authorized overview and approval queue → inspect pending before/after/reason; no blanket audit exemption → inspect academic results/reports. A different authorized Principal may release a completed Teacher report manually; Student sees only own released PDF. Seed/tests intentionally leave financial proposal pending and student report unreleased. Review/approval clicks must represent a human decision.
5. **Staff:** own profile/attendance/leave/pay advice (empty if none recorded), notices/support/account → school payroll summary/registry roster denied. No invented shift or salary record.
6. **Private assistant:** if explicitly enabled locally, use deterministic adapter with exact own/assigned dates; citations open authorized modules. Guarded actions show validated preview and explicit nonce confirmation. Unsupported intent asks for details. It is not an external model. Voice/XLSX and several requested AI write tools remain incomplete; see matrix.

## Tests and evidence

```powershell
pnpm erp:test
pnpm erp:typecheck
pnpm erp:lint
pnpm erp:test:integration
pnpm erp:build
$env:ERP_E2E_BUILD = '1'
pnpm erp:test:e2e
Remove-Item Env:ERP_E2E_BUILD
pnpm --filter @scott/erp demo:test
pnpm --filter @scott/erp verify:integrity
pnpm audit:dependencies
pnpm check:ci
```

Standard DB/browser tests add isolated synthetic records and retain source history; they never seed/reset demo. E2E runs two sequential fixture batches to preserve real login limits. Demo:test operates **only on the explicit demo** with the generated private packet: eight real role journeys plus authenticated own-report job/download/denial. It creates additional synthetic report/audit records, not financial approvals. Traces are off and raw output belongs in ignored local logs. Screenshots are private `docs/evidence/erp/phase17/` (8identities×390/1440); results/logs/PDF are root `.local/erp`. No credentials appear in tracked evidence. Read the report for actual executed results rather than assuming every command above ran on every checkout.

## Shutdown, recovery and reset boundary

Use Ctrl+C for foreground app processes; stop hidden processes only after checking exact executable/command line, parent/worker and listener ownership. Close only the ERP process you started; its worker is coupled to that server. Do not stop owner website/Mongo/Mailpit to resolve a port collision. Keep private state/TLS/credentials/database/file roots. On a retained host, restart matching native services using known paths/PIDs and additive setup; reauthenticate after grant changes. A DB outage returns unavailable; do not initialize a replacement database or weaken auth to hide it.

Backup: `pnpm --filter @scott/erp backup:drill`; independent recovery: `pnpm --filter @scott/erp backup:restore <exact-private-archive-uuid>`. Both create fresh targets; no cutover or source overwrite. Preserve archive **and private key**, review hashes/indexes/files/current authorization before any approved cutover. Full [restore runbook](backup-restore-runbook.md) describes non-atomic DB/file and local key-custody limitations.

**No reset was executed.** Existing `reset` is destructive even with synthetic records: only exact DEMO/test target, explicit matching ERP_RESET_CONFIRM and `--confirm-local-reset` are accepted; audit/schema are retained. Before any reset, obtain owner authorization naming the exact isolated DB and file scope, take/review a recoverable backup, and inspect reset.mjs. Do not run it against retained demo/test history merely to make tests/seed pass. Do not erase private packets/restore targets/clean clone automatically; those are recoverable review evidence. A reset is not recovery.
