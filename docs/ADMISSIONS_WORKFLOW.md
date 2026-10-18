# Public application and secure tracking operations

Prompts 13/14 extend the existing Next.js backend. No Express server, ERP, payment collection, identity-number collection, sensitive demographic fields, file upload or saved draft is enabled. The ordinary college database remains unapproved and closed to applications. Screenshots and test policies are explicitly synthetic.

## Before enabling real intake

In `/studio/programs`, an Admin verifies genuine program facts, published subjects/combinations, eligibility and open intake. In `/studio/admissions`, management must supply and approve current admissions, a future verification expiry, internal approval evidence and the online application policy. The policy needs a revision, privacy notice, guardian permission statement and approved retention review period. The notice must explain the necessity/purpose of applicant name/email/Pakistan phone, guardian name/relationship/phone and previous academic records; access, storage, retention/disposal/backups and a working privacy-rights contact route. The enable checkbox and publication confirmation are explicit management approval actions. This implementation does not supply a real institutional policy.

Unconfirmed, withdrawn, expired, closed or future intake, disabled application policy, unavailable programs and unapproved combinations are rejected at the backend. Only current approved open programs are offered. Fixed published subjects are shown when no selectable combinations exist; otherwise the chosen combination must exactly match a currently approved string. Program and subject snapshots are retained with each application. Submission is never an automated eligibility decision.

Change the policy revision whenever policy text or retention changes. Each rendered form also carries an HMAC of the exact approved policy; even accidental revision reuse cannot accept stale consent. A changed notice returns 409, preserving the entries in the current page so the applicant can review the new notice separately before re-entering. Entries are only page memory: keep the tab open until a receipt arrives; no draft/resume feature is claimed. No personal draft is put in localStorage, sessionStorage or a readable cookie. Browser autofill remains under the applicant’s control.

## Application contract and receipt

Run `pnpm seed` after installing this update, including before a production rollout, to create the new additive unique/expiry/review indexes. It preserves existing records and settings. Production disables automatic index building; do not omit this deployment step or run a destructive index synchronization.

`POST /api/admissions` accepts same-origin JSON up to 32KiB and an `Idempotency-Key` of 16–128 safe characters. Shared strict Zod contracts live in `apps/web/src/lib/admissions/contracts.ts`:

- `applicant`: name (100), email (254), Pakistan phone normalized to +92.
- `guardian`: name (100), relationship parent/guardian, Pakistan phone.
- `programSlug`, approved `combination`, 1–5 `academics` rows: exam (100), board (160), year 1970 through the current year, integer total 1–100,000, integer obtained 0–total.
- `policyRevision`, `policyToken`, `consent: true`, `guardianConsent: true`.

Unexpected keys, CNIC/B-Form, demographic fields, attachments, HTML and malformed numbers are refused. Multipart bodies return 415; `/api/uploads` also remains disabled. No original record or sensitive document is emailed.

The MongoDB commit creates a random UUIDv4 `SC-` reference, payload-bound HMAC idempotency keys, a same-day duplicate fingerprint, consent policy snapshot, retention-review date and submission audit. Existing keys with different payloads return 409. Concurrent unique-index collisions recover the original receipt. Same-key retries after intake closes can recover an already committed receipt without creating a new application. Legacy minimal application documents are preserved but cannot enter the new tracking workflow (`contractVersion: 2` is required).

Only a committed application produces a receipt. A lost response can be retried with the same body/key; the browser retains both in memory. Email has separate college notification and applicant acknowledgment states, timestamps and a 60-second delivery lease. A failed email stays pending without undoing the application. The receipt distinguishes saved application from pending email and offers a safe retry. SMTP acceptance is not inbox delivery. A process crash after SMTP accepts a message but before MongoDB marks it sent can repeat that email; delivery is at least once, while application persistence is idempotent.

Run `pnpm --filter @scott/web email:retry` to process up to 50 pending records per workflow and live tracking-code outbox items. Production must run a monitored bounded retry worker; this command is not a claimed deployed scheduler.

## Independent email verification

`/admissions/track` never performs a public name, roll-number or reference-only search. Initiation posts reference/email to `/api/admissions/tracking/start`. Well-formed matching and nonmatching requests receive the same generic response and random 256-bit challenge. SMTP runs with Next.js `after` after that response, keeping SMTP timing and existence out of the initiation response. The UI says delivery may be delayed and never claims an email was sent merely because initiation succeeded.

An eight-digit cryptographically random code is delivered only to the stored matching application email through configured SMTP. Local SMTP is Mailpit at `127.0.0.1:1025`, with inbox at `http://127.0.0.1:8025`. The code is valid for ten minutes, for the browser that initiated it, with at most five attempts. Stored verification values are HMACs; the pending retry outbox uses AES-256-GCM under a context-derived key from SESSION_SECRET, and removes encrypted code material after SMTP acceptance, inapplicability or consumption. TTL cleanup removes expired challenges; expiry is also checked explicitly on every operation.

Verification posts challenge/code to `/api/admissions/tracking/verify`. Atomic consumption prevents replay. The response places a random 256-bit status credential in an HttpOnly, SameSite Strict, `/api/admissions/tracking`-scoped cookie, Secure on HTTPS. Only its HMAC is stored. Status sessions expire after 15 minutes even if TTL cleanup has not run. A session identifies exactly one application; user-supplied reference/query parameters cannot select another record. `POST /api/admissions/tracking/status` ends the session and expires the cookie. Reverification is required after expiry or sign-out. Codes/tokens/IDs never enter links, sitemap, analytics or operational logs.

Initiation has global and identity-pair minute limits; verification has an IP minute limit plus the durable per-challenge cap. Counters are MongoDB atomic updates. TRUST_PROXY must only be enabled behind a proxy that overwrites forwarded IPs; otherwise the conservative local/global bucket is shared. Perimeter abuse controls and delivery monitoring are production requirements.

All personalized API responses use no-store. Application/tracking pages are dynamic, noindex and no-cache; API responses have noindex headers. Status returns only reference, program snapshot, applicant-safe current status, receipt/update dates and status history. It never returns name, email, phones, guardian details, marks, approval evidence, internal notes, database IDs or attachments. There is no third-party analytics or public search endpoint. The public page shell contains no personalized status; the verified API retrieves it.

## Authorized review and retention

An Admin opens **Application status review** inside `/studio/admissions`, loads a known reference and changes Received / Under review / Additional information requested / Approved / Declined. Editors and unauthenticated clients cannot read or mutate this endpoint. Updates require the exact review version, are atomically appended with timestamp/actor/private note, and appear on a fresh verified status request. There are no free-text public notes; the additional-information state gives a fixed safe contact instruction. A maximum of 200 history entries bounds the record and then requires administrative attention. This desk does not expose academic/identity records or decide eligibility; staff use the college’s separately authorized review process.

Application personal fields and audit/policy snapshots are excluded from ordinary model queries. This is not encryption at rest: production needs authenticated private MongoDB, encrypted protected storage/backups, access controls and a documented operator procedure. The approved `retentionDays` computes `retentionReviewAt`; applications have no deletion TTL. `pnpm --filter @scott/web admissions:retention` emits only the count due for authorized review and changes no records. Management must assign an operator and disposal/backup procedure before enabling collection. Never erase a database to complete this task. Expiring OTP/session/rate metadata alone has TTL indexes.

Keep SESSION_SECRET private. Rotation invalidates existing sessions/codes and encrypted pending-code material; coordinate rotation and in-flight idempotent retries during maintenance. Use an appropriate secret backup/recovery procedure. Do not place secrets, personal data, code bodies or raw errors in logs.

## Production dependencies and scope boundary

Local Mailpit capture is tested. External delivery, production sender/domain ownership, SPF/DKIM/DMARC, authenticated secure SMTP, TLS, actual intake facts, privacy/guardian approval and operational retention handling are not approved or deployed. `.env.example` documents the configured SMTP channel. No SMS delivery is claimed. Complete the college’s real setup and an external-delivery check before opening intake.

`pnpm test:intake` runs sequentially on port 3700 with a unique guarded loopback test database. Fixtures use `.test` addresses, synthetic programs/policy and labelled records; accounts are disabled afterward and databases retained. Do not run browser suites concurrently: they share the isolated `.next-news-e2e` compiler output. Source reconnaissance from Prompts 01 and 11/12 is preserved; no legacy form is submitted or real student record imported. Prompt 15 remains outside this authorization.
