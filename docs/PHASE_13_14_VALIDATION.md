# Prompts 13 and 14 — application and secure tracking

Completed locally on 15 October 2026. The supplied documents are implementation requirements; they are not institutional approval. The existing Next.js application, ivory/ink/blue design, source audit and all earlier content gates are retained. Stop before Prompt 15. No deployment, commit, database erasure, real application, external email delivery or new factual/media approval is claimed.

## Result

`/admissions/apply` provides five accessible steps: applicant, guardian/contact, program/approved subjects, repeatable academic records, and review/consent. Shared strict schemas validate Pakistan numbers, length/year/marks bounds and both consents. Step navigation preserves page-memory entries. Privacy notice revision plus an exact-policy HMAC prevents stale consent. No saved draft, CNIC/B-Form, demographics or attachments are enabled; malformed multipart and unexpected sensitive fields are refused.

Server submission checks effective verified intake, an explicitly approved collection/guardian/retention policy and an approved open program/combination. It commits an unpredictable reference, consent snapshot, review date and audit before returning a receipt. Payload-bound idempotency and unique indexes cover concurrent/uncertain retries. Separate email legs use durable states/leases; pending delivery can be retried without another application.

`/admissions/track` requires reference/email followed by an eight-digit email code. Initiation is generic; durable encrypted outbox delivery runs after the response. Codes expire after ten minutes, are browser-bound, allow five attempts and are consumed atomically. A 15-minute HttpOnly/Strict/scoped status session identifies one application. Expiry/replay/other-browser access is rejected. No token goes in URLs or public analytics. Tracking returns safe status/history only, and all personal routes are noindex/no-store.

The Admissions CMS now includes minimal-collection policy approval and Admin-only versioned status review. Private notes and identity/academic data never enter the tracking/review DTO. Authorized statuses are Received, Under review, Additional information requested, Approved and Declined. Retention is an explicit review date/report; no application deletion TTL or destructive migration is added. Operational instructions are in [ADMISSIONS_WORKFLOW.md](ADMISSIONS_WORKFLOW.md).

## Commands and actual outcomes

| Command                                                                   | Outcome                                                                                                                                             |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm test`                                                               | 30 tests passed, 8 files; final run 38.42s                                                                                                          |
| `pnpm test:integration`                                                   | 33 tests passed, 7 files; 5.32s                                                                                                                     |
| `pnpm test:program-admissions`                                            | 4 browser tests passed; 59.8s                                                                                                                       |
| `pnpm test:intake`                                                        | 4 browser tests passed; 27.9s                                                                                                                       |
| `pnpm test:contact-programs`                                              | 5 browser tests passed; 1.1m                                                                                                                        |
| `pnpm test:news`                                                          | 4 browser tests passed; 1.1m                                                                                                                        |
| `pnpm test:media`                                                         | 5 browser tests passed; 1.4m                                                                                                                        |
| `pnpm test:e2e`                                                           | 12 browser tests passed; 56.4s                                                                                                                      |
| `pnpm typecheck`                                                          | Next route types generated; TypeScript passed                                                                                                       |
| `pnpm lint`                                                               | Passed, zero warnings                                                                                                                               |
| `pnpm format:check`                                                       | All matched files passed                                                                                                                            |
| `pnpm build`                                                              | Final standalone production build passed: compile 2.1s, TypeScript 6.0s, 22 static generation tasks completed; application pages/API routes dynamic |
| `pnpm seed`                                                               | Additive indexes created; admissions setting remained unapproved; no institutional content seeded                                                   |
| `pnpm --filter @scott/web admissions:retention`                           | Zero normal applications due; count only, no records changed                                                                                        |
| `node --env-file=apps/web/.env.local .local/phase13-production-smoke.mjs` | 37/37 standalone HTTP checks passed against ordinary port 3000 and isolated synthetic port 3600                                                     |

Total automated tests: **97 passed** (30 unit + 33 integration + 34 browser), plus **37 production HTTP checks**. Tests ran against real local MongoDB 8.3 and Mailpit; fault injection is explicitly identified below. Browser suites ran sequentially and retain synthetic databases while disabling test editorial accounts. Hosted CI/Docker execution was not performed; CI now includes the new intake suite.

The production smoke submitted a fresh synthetic application through the built server, confirmed one record across retries, captured the receipt and after-response code in Mailpit, verified status, refused replay and anonymous staff review, and invalidated status after session exit. It also checked both page gates, metadata, no-store/no-referrer and sitemap exclusion. Its saved output contains check names/results, no credentials, codes or session tokens: [production-checks.json](evidence/phase-13-14/production-checks.json).

## Acceptance evidence and regressions

- New browser acceptance fills all steps, checks empty-field and invalid-marks summaries/focus, adds/removes academic rows, uses keyboard Enter to advance, navigates Previous without losing entries, reviews/consents, and obtains an actual persisted receipt plus local email. It aborts the response after the backend commit, then retries and verifies exactly one record. Shared UI includes a synchronous in-flight guard and hydration readiness.
- Shared/client/server contracts reject unknown sensitive fields, malformed phone/year/marks, forged combinations, attachments/multipart, cross-origin submissions and malformed references. Integration tests exercise simultaneous submissions, key/body conflict, closed intake and stale policy HMAC. A mocked database-connection failure produces no receipt/record; the same retry then commits once. Injected SMTP failures retain pending acknowledgment and encrypted verification outbox work; retries recover. These are controlled fault injections, not a claim that physical MongoDB/SMTP outages were performed.
- Real local email/browser tracking covers wrong-code recovery, cookie attributes, unauthorized second browser, safe live staff updates, reload/back navigation, session exit, generic unknown and expired states. Integration tests independently cover the five-attempt cap, expired challenge/session checks without waiting for TTL cleanup, code replay, other-browser binding and separate applicant sessions. Admin/Editor authorization and optimistic status-update conflicts are tested. Internal notes and all private fields are excluded.
- Application review and tracking layouts fit CSS widths 360, 390, 768, 1024 and 1440 without horizontal overflow. Axe WCAG AA checks pass on review/tracking/status views; shared regression tests cover navigation, focus return, reduced-motion/shared states and all earlier public pages. This is automated/local accessibility evidence, not a human accessibility certification.
- Browser tests initially used broad alert/status locators that became ambiguous after the new status desk; assertions now target the correct region. Historical expectations for unavailable tracking and the legacy partial API were updated to the implemented verified tracking/strict 422 contract. A Contact publication regression navigated before the save completed; it now waits for publication confirmation. The tracking Back test similarly raced navigation to `about:blank`; it now waits for each URL. Tracking also revalidates status on history/page restoration. Final regressions pass.
- Policy revision validation was tightened to plain text so an approved notice revision cannot be impossible for the application contract to submit. The unit regression rejects markup revisions. Final UI error-summary links use human field labels; the native production capture verifies those labels and focus. Small copy refinements after the browser suite were checked in the final production build/native browser and did not change the tested flow.

Development News logging again included the previously recorded destination-stream error during rapid navigation, while all assertions passed. Shared image-retry tests intentionally request a missing demo image and log its 404. Neither is concealed as a clean log or presented as a production failure. The new standalone admission flow completed all 37 checks.

## Screenshots and content boundaries

There are 28 new screenshots: 22 Playwright PNGs and 6 native-browser JPEGs. [captures.json](evidence/phase-13-14/captures.json) records exact bitmap dimensions/times/sources; [SCREENSHOTS.md](evidence/SCREENSHOTS.md) links every image. Native full pages are 1264 pixels wide; actual viewport images differ with panel size and are recorded rather than claimed as fixed test widths. Playwright provided the exact breakpoint checks above.

Representative views:

- [Application form — synthetic approved intake](evidence/phase-13-14/production-apply-native.jpg)
- [Application validation — final human labels](evidence/phase-13-14/production-apply-errors-native.jpg)
- [Ordinary intake remains closed](evidence/phase-13-14/production-apply-closed-native.jpg)
- [Secure tracking](evidence/phase-13-14/production-track-native.jpg)
- [Synthetic persisted receipt](evidence/phase-13-14/application-receipt.png)
- [Synthetic live staff status](evidence/phase-13-14/tracking-under-review.png)

No legacy form was submitted, source photograph imported or real applicant data used. Existing nine-page source screenshots and the legacy content/asset audit are preserved. Synthetic offerings, policies, names, marks and `.test` addresses demonstrate behavior only. The ordinary database has no approved enabled policy or applications. Production SMTP/sender/domain verification, actual open offerings, approved privacy/guardian policy and operational retention/disposal/backups remain college prerequisites. Mailpit capture is not external inbox delivery.

## Exact changed project files

The appended inventory distinguishes authored files, the generated Next type reference and evidence. The repository started with its project files untracked; no staged/committed diff is claimed.

## Handoff

Use the application notice/guardian/retention fields in `/studio/admissions` only after the college supplies real approval. Run additive `pnpm seed` when installing the update. Follow the retry/retention operational guide before production intake. The next recommended authorized stage is Prompt 15, after user approval; no Prompt 15 implementation is included.

### Authored source and project documentation

- .github/workflows/ci.yml
- AGENTS.md
- apps/web/.env.example
- apps/web/next.config.ts
- apps/web/package.json
- apps/web/playwright.intake.config.ts
- apps/web/scripts/admission-retention.ts
- apps/web/scripts/retry-email.ts
- apps/web/src/app/(editor)/studio/admissions/page.tsx
- apps/web/src/app/(site)/admissions/apply/page.tsx
- apps/web/src/app/(site)/admissions/page.tsx
- apps/web/src/app/(site)/admissions/track/page.tsx
- apps/web/src/app/api/admissions/route.ts
- apps/web/src/app/api/admissions/tracking/start/route.ts
- apps/web/src/app/api/admissions/tracking/status/route.ts
- apps/web/src/app/api/admissions/tracking/verify/route.ts
- apps/web/src/app/api/editor/admissions/review/route.ts
- apps/web/src/app/globals.css
- apps/web/src/components/sections/admission-application.tsx
- apps/web/src/components/sections/admission-review.tsx
- apps/web/src/components/sections/admission-tracker.tsx
- apps/web/src/components/sections/admissions-editor.tsx
- apps/web/src/lib/admissions/contracts.ts
- apps/web/src/lib/content/admissions.ts
- apps/web/src/lib/email/index.ts
- apps/web/src/lib/errors/index.ts
- apps/web/src/models/index.ts
- apps/web/src/services/admission-applications.ts
- apps/web/src/services/admission-delivery.ts
- apps/web/src/services/admission-review.ts
- apps/web/src/services/admission-tracking.ts
- apps/web/src/services/admissions-editor.ts
- apps/web/src/services/submissions.ts
- apps/web/tests/contact-programs-e2e/contact-programs.spec.ts
- apps/web/tests/fixtures/admissions.ts
- apps/web/tests/intake-e2e/intake.spec.ts
- apps/web/tests/integration/admission-workflows.test.ts
- apps/web/tests/program-admissions-e2e/program-admissions.spec.ts
- apps/web/tests/unit/admission-workflows.test.ts
- apps/web/tests/unit/program-admissions.test.ts
- docs/ADMISSIONS_WORKFLOW.md
- docs/DECISIONS.md
- docs/EDITORIAL_CONTENT.md
- docs/NEEDS_COLLEGE_CONFIRMATION.md
- package.json
- PROJECT_BRIEF.md
- README.md
- docs/PHASE_13_14_VALIDATION.md
- docs/evidence/SCREENSHOTS.md

Generated reference: apps/web/next-env.d.ts was regenerated by Next.js. Evidence: all 28 images plus captures.json, production-checks.json, data-audit.json and regression-captures-refreshed.json in docs/evidence/phase-13-14. Local helper scripts/traces and credentials remain ignored.

Data audit: all six retained intake fixture databases have zero enabled synthetic administrators; the final fixture has two synthetic applications. The ordinary database remains unapproved, with application policy disabled and zero applications.
