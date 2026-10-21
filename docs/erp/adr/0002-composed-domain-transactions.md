# ADR0002 — compose guarded actions with canonical domain transactions

Status: implemented for explicitly authorized synthetic Phase13; no production or institutional-policy approval. Supersedes no prior database/auth boundary decision.

Problem: committing a proposal/nonce separately from attendance or an approval can leave duplicate or misleading success after a crash. Reimplementing manual business logic inside an assistant creates a second authorization/policy path. A preparation must validate the real service without posting business effects.

Decision: a server-only AsyncLocalStorage context permits nested existing transaction() calls to reuse the current Mongo DB/session. No actor/grant bypass is carried by that context. Existing write() retains its user/relationship fences, resource authorizer, payload/idempotency checks, policy logic and audits. All chosen action services execute sequentially in one transaction with proposal CAS and immutable receipt. Standalone calls still create their ordinary snapshot/majority transaction with safe driver retry.

Preview transaction explicitly starts a snapshot transaction, runs only audited allowlisted canonical Mongo-only operations, captures the exact authorized diff, then always aborts/endSession. No detached tasks, parallel operations on the same session, filesystem writes, network adapters, email delivery or external service calls are allowed inside a preview. Known rate counters and denial audits are operational writes outside the preview transaction; budgets are not refunded. Future tool additions require inspection of all side effects and equivalent tests.

The real principal/session/grants are always derived afresh. Human confirmation revalidates authority/source/policy/date, current privileged MFA and independent approval; the assistant never obtains elevated credentials. Final success requires the persisted action receipt. Local confirmation secrets remain hash-only at rest; refresh cannot automatically execute. Raw chat is not retained.

Alternatives rejected: duplicating domain mutation implementations; separate proposal/domain commits with optimistic claims of atomicity; triggering the assistant through privileged service accounts; executing real preview writes and deleting them afterward. These weaken auditability or require destructive compensation. A real external side effect would need a post-commit outbox and separate approval, not transaction composition.

Verification:14 new DB cases include concurrent confirmation (same saved receipt and one outbox event), always-aborted preview, stale roster/revoked assignment, identity/nonce isolation and injected final-audit failure after writes, proving full rollback. Full183 DB cases preserve existing standalone domain behavior. Relevant privacy/bounds and manual service map: guarded-actions.md.
