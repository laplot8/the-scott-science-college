# Proposed ERP architecture and implementation contract

Status,20 October2026: owner “complete01 and02” accepted ADR-0001 for local implementation; subsequent “continue” with03/04 implemented those modules sequentially. Actual schemas/controls/tests and limits are in prompt-01-validation.md through prompt-04-validation.md, registry-implementation.md and scheduling-design.md. The blueprint below remains the architectural contract for later phases; unimplemented05–17 controls are requirements, not claims of working software. No live policy or production approval.

## Application boundary

Retain the website at `apps/web`; add `apps/erp` only in Prompt 01. Use existing compatible pinned Node/pnpm/Next App Router/strict TypeScript/Mongoose/Zod and testing tools after bootstrap compatibility/security checks. No Express, replacement website, root relocation, shared domain schemas or identity federation. One lockfile; explicit workspace members and additive ERP commands. Start with app-local UI primitives using the approved light institutional visual language; extract shared packages only for demonstrated stable contracts and review both consumers. No fabricated dashboard data.

ERP request path: authenticated route or server action -> bounded schema/CSRF/origin checks -> centralized policy -> domain service -> ERP repositories -> ERP database transaction -> audit/outbox -> durable receipt. Repositories cannot be imported by client modules. Read DTOs are explicit allowlists. Private routes, API results and generated files use no-store/noindex; no public static generation, service-worker persistence or shared website cache. Health/readiness is local, minimal and secret-free.

Logical server domains: Identity & Policy; Academic Registry; Timetables; Attendance & Leave; Learning; Assessments; Communications & Support; Student Fees; Payroll & Khata; Reports/Analytics; Private AI Orchestration. Create only modules needed for each vertical slice. Services own transitions and invariants. HTTP/UI/AI/worker callers use the same contracts. Report/AI access cannot bypass service authorization.

```mermaid
flowchart LR
  subgraph Website[Existing public website]
    W[apps/web and studio] --> WD[(Website database)]
  end
  subgraph ERP[Proposed private ERP]
    U[Authenticated ERP UI] --> A[Session and policy guards]
    AI[Private AI proposals] --> A
    A --> S[ERP domain services]
    S --> DB[(Separate ERP replica set)]
    DB --> J[Leased outbox and report worker]
    J --> F[Private files and scoped downloads]
    J --> N[Local notification sink]
  end
```

There is no identity/data bridge between applications. External messaging and model processing remain disabled until separately approved.

## Local topology (proposed, not configured)

| Service    | Endpoint/boundary                                                                                                                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Website    | Preserve existing localhost3000 and retained review4500; website DB27018 and Mailpit1025/8025 unchanged.                                                                                               |
| ERP        | Separate loopback host 127.0.0.2:3100 for basic development; TLS proxy 127.0.0.2:3443 for authentication/E2E. Verify host binding; no silent fallback to website host or occupied port.                |
| ERP Mongo  | Separate process/container, loopback27028, single-member replica set `scottErpLocal`, separate data volume, authentication enabled. `scott_erp_demo` plus uniquely named `scott_erp_test_*` databases. |
| ERP mail   | Separate sink SMTP1035/UI8035, no relay. WhatsApp and external mail dispatch disabled.                                                                                                                 |
| ERP worker | Separate local process from ERP package, same domain contracts and ERP-only scoped credentials; no public listener.                                                                                    |
| ERP files  | Ignored private path such as `apps/erp/.local/private-files`, outside web/public/build roots; metadata in ERP DB. No website-media access.                                                             |

Bootstrap must check occupied ports, replica-set discovery addresses reachable from both host/container, writable primary and transaction round trip. Never convert or reuse the website Mongo instance. Docker is unavailable on this host; select and verify a native authenticated replica-set equivalent or use an approved Docker host without changing website services. Native setup must use an independent path/port and protected generated secrets. No infrastructure is provisioned by this blueprint.

ERP server config names proposed: ERP_APP_ORIGIN, ERP_MONGODB_URI, ERP_DATABASE_NAME, ERP_SESSION_SECRET, ERP_FILE_ROOT, ERP_MAIL_HOST/PORT, ERP_EXTERNAL_SENDS_ENABLED=false and ERP_AI_PROVIDER=disabled. Server-only validated keys; refuse website DB names/credentials, unsafe remote hosts in demo mode and production activation. Generate credentials locally; never copy `.env.local` from the website. Runtime database user has only needed ERP DB access, not admin/dropDatabase/user administration; provisioning/migration identity is distinct. Test identities are restricted to their individual DBs. No credential-bearing URI in logs or documentation.

## Identity and authorization

Separate ERP User, RoleAssignment, PermissionGrant, Session and recovery/MFA records. Opaque random server-side sessions, keyed token digest, expiry checked independently of TTL deletion, rotation at sign-in/privilege changes and live disabled/revoked checks. Separate keys, cookie name, audience and password/reset flows; never read `scott_editor` or grant ERP access from website roles. Use host-only Secure/HttpOnly/SameSite cookies on ERP TLS at 127.0.0.2, distinct from website localhost/127.0.0.1; no Domain cookie. Ports alone do not isolate browser cookies. Bind/Host validation must prevent serving ERP on the website host, and ERP must reject website sessions and enforce exact ERP Origin/CSRF tokens. Generate a local certificate with the ERP IP SAN; do not change system trust/hosts automatically. Bootstrap verifies this loopback topology before implementation; if unavailable, return an alternative host design for review instead of sharing cookie hosts. Future site/SSO choices require review. No website script/session bridge.

Policy interface: `authorize(actor, action, resource, context)` resolves actor/session from server state, grants from DB, school/resource scope, effective assignment/enrollment, action date, current revocation, field set, workflow state and policy version. Invalid/missing context denies. Explicit action permission AND resource relationship AND field permission are required. Multiple roles union only scoped grants; explicit deny, no-self-approval and conflict rules win. Role-switch UI cannot invent authority. Principal receives named grants, never a blanket bypass. Privileged actions require fresh configured MFA; bootstrap/recovery cannot create a permanent exception.

Query predicates restrict school/owner/assignment before fetch, then authorize resulting DTOs. Every mutation rechecks scope/state/version inside its transaction. For races with revocation/roster changes, transactions must compare-and-update a shared authorization/roster fence also incremented by changes; a stale snapshot alone is insufficient. Historical teaching assignment does not automatically permit edits after current revocation; correction policy is separately granted. Uniform unauthorized resource responses prevent enumeration.

## Consistency and jobs

Use an authenticated replica set for bounded multi-document transactions. A mutation transaction includes domain writes, immutable revision, AuditEvent, OutboxEvent and IdempotencyReceipt as needed. Expected aggregate version is mandatory on conflicting edits; transaction retries are bounded, only for classified transient/unknown-commit cases. Never retry a business mutation blindly. Return the existing durable receipt after uncertain success. No network send/file scan/LLM call inside a DB transaction.

Idempotency scope: school + actor + action + key, unique; canonical payload hash includes resolved IDs, policy/version and relevant roster revision. Same key/different hash => conflict; same hash => same result. Financial unique business references remain permanent even after request-key expiry. Assignment/timetable overlap uses transactional guard documents per teacher/section/room/calendar period; unique indexes alone cannot prevent date-range overlaps. Never promise distributed exactly-once external delivery.

Start Mongo-backed OutboxEvent/ReportJob workers: atomic lease claim, lease owner/version/expiry, heartbeat, bounded attempts/backoff/jitter, dead-letter/quarantine and manual retry permission. Unique consumer dedup key (eventId, channel, recipient, templateVersion). Domain commit is exactly-once by idempotency/invariants; dispatch is at least once with provider dedup if available. Leases must be renewed/checked on completion so expired workers cannot overwrite newer work. Worker rechecks consent/authorization at execution; revoked access cancels pending sensitive outputs. External channels stay DisabledByPolicy until signed off; never mark queued as sent. Provider adapters expose accepted/delivered/failed/unknown separately.

Private-file interface: quarantine upload -> validate type/signature/size/quota -> clean scan -> authorized metadata link -> read/download guard -> expiring access -> retention. Local test scanner is explicitly synthetic; missing real scanner fails closed for live use. Opaque keys, safe names, encrypted storage/backup design and participant/subject ACLs; no raw path in APIs. Download capabilities are short-lived, purpose/actor bound, and check live permission; report creation does not confer permanent access. Store objects before metadata commit in quarantine and clean unreferenced objects through governed jobs; never claim filesystem+Mongo atomicity.

## Audit and observability

AuditEvent: eventId, schoolId, occurredAtUTC, actorId/type, session reference hash, requestId, action, resourceType/id, fromState/toState, aggregateVersion, allowlisted changed-field names/redacted diff, reasonCode, policyVersion, approvalId, idempotencyReceiptId, correlation/causation IDs, outcome. Never log passwords, tokens, guardian numbers, salaries, full prompts or attachment contents. Sensitive detailed revisions live under separate access. Business audit failure rolls back the mutation; denied requests generate separately rate-bounded security events. Runtime role cannot update/delete audit events; append-only is an application/DB privilege property, not protection against database administrators. Tamper-evident external retention requires separately approved infrastructure.

Structured logs use request IDs, stable safe error codes and timings. Monitor authorization denies, session throttling, transaction retries/conflicts, outbox age/failure, report queue latency, scan failures and reconciliation drift. Avoid student-name/ID metric labels. Role-scoped exception center shows policy-pending and failed work without exposing finance/PII to unrelated roles. Readiness checks DB/transaction/index prerequisites without returning credentials or private counts.

## Backup and future delivery boundary

ERP backup consists of its DB, encrypted private objects and protected restore metadata; website backups remain separate. Snapshot/export permissions belong to operations, not general Principal UI. Restore only into a separately named isolated ERP test target, verify checksums, references, ledger totals and protected downloads, and record drill evidence in Prompts 15/17. No backup/restore is run now. Retention periods and recovery targets await policy decision P10.

Independent future build/deploy units and environment files are required, but no deployment workflows, DNS, credentials, hosting or production configuration are created. Existing CI remains verification-only. ERP feature PRs target integration/erp; no automatic merge. Integration to develop and promotion to main require explicit review/authorization. Local commits are authorized; pushing/opening PRs requires authorization. Record absent independent review honestly.

## Threat model and required negative checks

| Threat / boundary                                             | Required control and evidence phase                                                                                                                 |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Student/teacher IDOR, forged role, assignment revocation race | Scoped query + service/field policy + authorization fence; A/B, wrong section/subject and concurrent revoke tests, 02–07/15.                        |
| Website cookie confusion, CSRF, fixation/brute force          | Independent session audience/keys, TLS cookie, exact origin/CSRF, rotation/throttling/MFA; website-session rejection, 02/15.                        |
| Clerk self-approval, replay, financial double post            | Independent approver, bound immutable requests, unique references, CAS/transactions/reversals; concurrent approval/payment/payroll tests, 09–10/15. |
| Malicious uploads, guessed URLs, SSRF                         | Quarantine/scan, safe filenames/streaming, no arbitrary fetch/host egress; ACL/scan/URL tampering tests, 06/08/14/15.                               |
| Prompt injection / LLM exfiltration                           | Untrusted content, minimized typed allowlisted tools, server scope, no arbitrary queries, explicit write confirmation; adversarial tests, 12–13/15. |
| Queue crash, stale report, duplicate external send            | Durable outbox, leases/dedup, execution/download reauthorization, truthful delivery status; fault injection, 05/08/14/15.                           |
| Private caching/log/backup leak or admin tampering            | no-store/minimized DTO/redacted telemetry, separate backup ACL/encryption, audit limits; route/export inventory and restore drill, 15/17.           |

External AI processing remains off pending provider/privacy approval. Synthetic deterministic adapter must identify itself as a local test adapter. AI write proposals can call only approved existing services after explicit human confirmation; they cannot set identity, grant permissions or bypass financial/academic approval.
