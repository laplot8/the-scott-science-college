# ADR-0001: Additive, independently secured local ERP

Date: 20 October 2026. Status: **Accepted for local implementation** by the owner's subsequent “complete 01 and 02” instruction. Institutional policy gates, production, imports and external sends remain unapproved.

## Context

The canonical private repository already has a pnpm workspace with website `apps/web`. No ERP is implemented. The pack's preference to preserve the website at its current root means preserving this existing location. Website editorial sessions and confidential submissions have a different purpose from student/employee/finance records. No disruptive migration is needed.

## Proposed decision

Add `apps/erp` in Prompt 01, retaining all website paths/default scripts. Use compatible pinned Next/TypeScript tooling, a separate local authenticated Mongo replica set/DB users, separate session/key/cookie audience and protected files, and a Mongo outbox/worker. Start app-local modules/components; no shared models/services. Use loopback3100/TLS3443, DB27028 and mail1035/8035 after conflict checks. Bootstrap must prove host/container replica-set connectivity and transaction support. No Redis or new remote repository.

Use exact integer PKR minor units backed by BSON Long / bigint with decimal-string API serialization, bounded arithmetic and no floating balances. Use immutable balanced financial journal batches plus operational allocations; separate Student Fees and Payroll/Khata permissions. Single institutional scope initially, explicit schoolId on records; no claim of a multi-tenant SaaS.

Use server-side RBAC plus record/field policy, independent financial approval, effective-dated relationships and version fences. Local ERP host 127.0.0.2 with TLS3443 is separate from website localhost/127.0.0.1; different ports alone do not isolate cookie hosts. Verify binding and certificate SAN without changing system hosts/trust; no fallback to shared cookie host. External messaging/AI disabled, synthetic fixtures only. These choices are engineering proposals, not approved academic/financial policy.

## Alternatives and trade-offs

| Option                                      | Assessment                                                                                                                                                                              |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ERP inside website routes and DB            | Fewer packages, but mixes sessions, private records, build/cache and release scope. Rejected for this contract.                                                                         |
| Separate repository                         | Strong source/release separation, but duplicates tooling and requires new owner authorization. No demonstrated workspace constraint requires it.                                        |
| Relocate website / broad monorepo packages  | Creates unnecessary disruption and coupled migrations. Existing workspace already supports an additive app.                                                                             |
| Reuse website Mongo server with new DB only | Cheaper process footprint but current local instance has no credential isolation/verified transactions. Separate authenticated ERP process avoids touching it.                          |
| Redis queue or external job vendor          | Additional infrastructure not yet justified; Mongo leases/outbox suffice for bounded local workloads. Revisit with measured throughput and operational requirements.                    |
| Decimal128 money                            | Exact alternative, but requires consistent decimal arithmetic library and serialization discipline. Prefer integer minor units unless approved requirements demand sub-paisa precision. |

## Consequences and approval boundary

One lockfile/shared CI edits still require both-app regressions. ERP auth duplicates concepts intentionally to maintain independent trust. Single-member local replica set proves transaction functionality, not production HA. Future separate deployment remains possible, unconfigured and unauthorized. No runtime migration, domain code, database or external integration is created in Prompt 00.

Owner checkpoint: confirm/amend these boundaries and whether Prompt 01 may begin. All three PDFs have now been reviewed. Changes to website location, shared identity/DB, money model or repository ownership must return to review. Institutional sign-offs in the policy register are separate from architectural acceptance.
