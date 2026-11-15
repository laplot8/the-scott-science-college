# Private guarded actions — Phase13

This is a structured, explicitly labelled deterministic local workflow inside the authenticated ERP. No external model is connected, no public bot exists and no natural-language text is trusted as authority. The user chooses an allowed action and dated assigned lesson or existing request, supplies schema-validated fields, reviews the exact proposal and explicitly confirms. Names do not identify attendance; stable DEMO roll codes do. Missing, duplicate or unrelated rolls fail. Empty absentees explicitly means every eligible student present; approved leave remains Leave.

## Authority and operations

| Tool                 | Canonical service / required authority                                                                            | Result after confirmation                                                                          |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| recordAttendance     | previewAttendance + confirmAttendance; actual assigned teacher, attendance.take and effective section AND subject | Exact preview roster locked once; canonical deduplicated guardian jobs remain BlockedConfiguration |
| requestOwnLeave      | requestLeave; own role-bound person and leave.request                                                             | Pending leave only; not approval                                                                   |
| createDiaryDraft     | createItem; assigned lesson, learning.write and cutoff                                                            | Diary Draft; separate publish workflow                                                             |
| draftNotice          | createNotice + authorResource; current exact audience/delegation                                                  | Notice Draft; no automatic publication/delivery                                                    |
| prepareOfficeRequest | createTicket; actual Clerk assignment and ticket.create support fields with own participation                     | General/Technical support request; no sensitive routing or self-approval                           |
| reviewLeaveRequest   | reviewLeave; actual Principal, named leave.review, independent reviewer, current source version/fresh MFA         | Existing governed request approved/rejected only                                                   |
| reviewFeeRequest     | reviewFee; actual Principal, finance.approve, verified proposer, independent reviewer/current version/fresh MFA   | Existing governed fee request approved/rejected only; exact canonical posting                      |

No salary/fee/grade mutation can be authored from free text. Financial review cannot manufacture a new request or bypass its approvals; manual service enforces self-approval denial. Reporting requests depend on the actual Phase14 report service and are absent from Phase13 UI rather than presented as a fake generator. Model-like strings in reasons/source labels never change tool identity, grants or a nonce.

## Transaction and replay contract

Server-only AsyncLocalStorage composes existing transaction-aware domain writers into one Mongo transaction. It carries only the current DB/session, never authority. Every nested canonical write still validates schemas, current actor/MFA/grants, resource fields/scopes, user fence, registry relationship lock, policy, idempotency receipt and audit. No general client-controlled transaction/session API is exposed. Existing standalone writes retain their transaction/retry behavior.

Preparation invokes canonical services inside previewTransaction, which always aborts, including any provisional session, domain row, ledger event, outbox event, domain receipt or success audit. Only operational rate counters and separate denial audits may persist. The resulting exact attendance roster/counts/source fingerprint/policy or governed request diff is then stored as an encrypted proposal. No unconfirmed business write survives.

Proposal identity, actor, opaque session hash, selected tool, encrypted payload/preview, source hash, authority snapshot, current policy/date prerequisites, five-minute expiry, execution key and nonce hash are HMAC-bound. Confirmation secret is returned once, held only in tab memory and never placed in URLs/logs/history. An opaque conversation ID links proposal and immutable receipt without retaining raw chat. Source identifiers in the proposal are resolved through actual domain services; client role, principal impersonation, arbitrary tools and extra fields are rejected.

On confirm: reauthenticate actual session; verify owner/session/HMAC/nonce/expiry/cancellation; reauthorize; compare assignment/profile/enrollment authority snapshot, policy/date and target versions; prepare/compare attendance again; atomically consume Pending, invoke the same canonical write, persist one immutable receipt and linked audit. Any failure rolls back the entire transaction. Concurrent same-proposal confirmations retry into the same saved receipt; a different nonce/session cannot retrieve it. Expired/cancelled proposals cannot execute. A new preparation requires another human preview/confirmation and cannot automatically retry a write. Locked attendance must use the existing independently reviewed correction flow.

Notification failure does not rerun attendance. Canonical event deduplication and the committed receipt remain decisive. Already completed receipt return still requires current owner/session/permission and an unexpired confirmation; history contains only own-session metadata, not preview payload or secrets. Refresh never auto-confirms or restores a confirmation secret.

## Storage, bounds and privacy

Additive migration12 creates aiActionProposals (find/insert/update) and aiActionReceipts (find/insert only), own-session/date index and unique school/proposal receipt index. No prior migration is rewritten and no business grant is added. Proposal payload and reviewed private diff use the existing authenticated encryption boundary; integrity covers immutable fields, while state transitions are server-CAS-controlled. Receipts link conversation/proposal/actor/tool/affected record/version/time. Runtime cannot edit/delete receipts. Raw prompts are not persisted; no proposal/log retention deletion policy is invented. Backup stays in the separate ERP database boundary.

20 preparations/account/hour; existing domain rate controls additionally apply (including support preview attempts). At most200 attendance roster entries and100000 UTF-8 preview bytes, five-minute confirmation expiry, session metadata history25. Disabled local adapter refuses both preparation and commit. Unknown live policies remain blocked; synthetic local rules are not institutional approval. Changing a source, policy, assignment, actor/session or approval version requires a fresh preview.

UI uses real dated own-lesson choices, own-person selector, typed forms, explicit outcomes, read-only reviewed diff/roster, acknowledgement checkbox, confirm/cancel controls, actual persisted receipt and own-session history. Other manual workspaces remain the authoritative correction/publication/request screens. Guardian contacts, salaries and support bodies are never exposed merely because an account has a Principal label.

## Phase14 report action dependency fulfilled

requestScopedReport is now registered only for named report.generate authority and calls the actual report service through the same aborted preparation/atomic confirmation contract. Preview shows format/period/section/subject/optional individual plus eligible count/source hash; source changes require a fresh preview. Confirmation returns a persisted real queued job receipt. No report file is fabricated by the assistant and no download/release permission is added by proposal confirmation. See reporting-implementation.md and prompt-14-validation.md.
