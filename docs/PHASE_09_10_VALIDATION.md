# Prompts 09 and 10 — Contact and Academics delivery

Implemented locally on 15 October 2026 in the existing Next application. The user supplied these two documents and requested continuation. Their instructions are implementation requirements, not approval of legacy contact details, programs, affiliations, media or production policies. Scope stops before Prompt 11. The delegated ivory/ink/blue design continues.

## Delivered behavior

Contact now has an editorial hero, approved phone/email/address channels, optional confirmed hours, a visit card, privacy-conscious Google Maps directions, working FAQ/help/report-issue links and a fully connected inquiry form. No map iframe or remote map request loads automatically. Missing channels, hours or coordinates are withheld rather than guessed. The form provides name/email, optional phone/subject, topic, message, privacy acknowledgment and a keyboard-hidden honeypot. Client/server Zod, same-origin/JSON/body limits, rate limiting and escaped text preserve the existing backend boundary. Pending blocks duplicate clicks; errors retain the message; retry reuses the payload key. Success identifies the saved inquiry reference.

The inquiry persists in MongoDB before SMTP. College-inbox notifications and sender acknowledgments have separate durable pending/sent states and times. Both use reference-only email content; submitted name/phone/subject/message are excluded. Either leg can queue independently. Retry skips sent legs and uses a bounded delivery lease. Records are retained; a crash between SMTP acceptance and recording sent status can repeat an email (at-least-once delivery). Local Mailpit capture does not prove external inbox delivery. No real college address was contacted.

Academics has server-rendered approved programs, literal keyword search, category filters derived from confirmed records, stable sorting, bounded pagination, consistent cards, subjects/combinations disclosure and working detail/admission-inquiry actions. Unknown optional facts show “Contact admissions for details.” Source references, approval identity and private state never enter public DTOs. Normalized title and slug uniqueness plus public deduplication prevent repeated cards. Hero images use the existing approval/file/consent gate. No stock campus/student photo or unverified scholarship statement is introduced.

Program desk adds authenticated draft/edit/review, explicit Admin approval, scheduling and reversible archival with optimistic versions. Ordinary edits remove public approval until reapproved. Category, current offering/source, release time, nondevelopment status and media permissions are checked before publication. Home, listing, existing minimal detail and sitemap share that gate. Full individual program design remains Prompt 11. Contact inquiry links resolve the actual approved program slug and prefill a bounded subject.

Public setting reads now require an approving ObjectId. Optional hours/coordinates are strictly validated. Production indexing is ready behind PUBLIC_INDEXING=true, production HTTPS and a separately approved matching Organization origin. Local previews remain noindex/disallow-all; private routes remain excluded. This phase does not authorize indexing or hosting.

## Actual validation

Only completed successful runs count as passing. All required local checks below are complete.

| Command/check                                                          | Actual result                                                                                                                                            |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck`                                                       | Passed: Next route generation and TypeScript, including verification scripts.                                                                            |
| `pnpm lint`                                                            | Passed with zero warnings.                                                                                                                               |
| `pnpm test`                                                            | 22 tests / 6 files passed in the final phone-validation run, 9.92s.                                                                                      |
| `pnpm test:integration`                                                | 20 tests / 5 files passed in the final run, 11.45s.                                                                                                      |
| `pnpm test:contact-programs`                                           | Five serial scenarios passed in 1.1m.                                                                                                                    |
| `pnpm test:e2e`                                                        | All 12 shared/Home/form regressions passed in 1.2m.                                                                                                      |
| `pnpm test:news`                                                       | Four About/News scenarios passed in 1.4m.                                                                                                                |
| `pnpm test:media`                                                      | All five article/Gallery scenarios passed in 2.0m.                                                                                                       |
| `pnpm seed`                                                            | Additive indexes created; data preserved; admissions stays unapproved.                                                                                   |
| `pnpm build`                                                           | Passed: production compile (9.5s), TypeScript, 17 static pages and standalone output.                                                                    |
| `pnpm --filter @scott/web exec tsx scripts/verify-contact-programs.ts` | All 20 production HTTP checks passed; normal public approved programs: 0.                                                                                |
| `verify-contact-outage.ts submit/retry`                                | Actual unavailable SMTP port: inquiry persisted once, both emails pending; recovery sent exactly two Mailpit messages and retained the original inquiry. |
| `pnpm format:check`                                                    | Passed: all matched files use Prettier style; source inventory and screenshot links verified.                                                            |

New integration checks verify exactly one persisted inquiry under idempotent retries, two real Mailpit emails, reference-only body content, private fields omitted from normal reads, both SMTP-failed legs pending, retry, lease exclusion, program roles/conflicts/duplicate titles/scheduling/edit withdrawal/archive and contact-setting approval identity. New browser checks verify client validation/focus, retained text after a real aborted request, disabled pending controls, actual persistence/reference/two emails, duplicate replay, verified tel/mail/map links, no iframe, program filter/search/pagination/refresh/back, private detail 404, detail/inquiry navigation, all five widths and real program editor publication/edit/reapproval/archive. Invalid consent, injection, honeypot, origin and rate-limit requests return consistent errors. Six new axe scans cover empty Contact/Academics, receipt, populated Contact/Academics and editor with WCAG 2/2.1/2.2 A/AA tags; this is tested coverage, not exhaustive certification.

Earlier failed runs identified an overlong synthetic MongoDB name (shortened to fit 63 characters), test actions that reloaded/typed before filter navigation finished (tests now wait for the intended URL), a ref-callback lint rule (the handler now invokes validation inside the actual submit event), and an older Organization fixture missing the newly required approving identity (fixture corrected while retaining the separate missing-approver test). No failed run is counted as passing.

## Evidence and content boundary

Standalone production verification stopped the owned development server, copied generated static/public assets into the standalone workspace, and ran `node --env-file=apps/web/.env.local apps/web/.next/standalone/apps/web/server.js` with HOSTNAME=127.0.0.1 and PORT=3000. Native screenshot viewport was 1280×720; captures.json records all 25 actual image dimensions. The real working app has zero approved program records and no approved contact setting.

SMTP outage verification started a separate built instance on port 3400 with an isolated scott_contact_outage database and unavailable loopback SMTP_PORT=1026. `pnpm --filter @scott/web exec node --conditions=react-server --import tsx scripts/verify-contact-outage.ts submit` returned 201 and confirmed Mongo persistence/pending states. After stopping that instance, the same command with `retry` used normal Mailpit, verified both sent states and exactly two messages. [smtp-outage.json](evidence/phase-09-10/smtp-outage.json) preserves the synthetic reference/result and local test database name. This demonstrates actual connection failure/recovery in addition to mocked integration cases.

The older News development run logged a destination-stream error during rapid navigation, while all four scenarios passed. A canceled development response remains the inferred explanation, not a confirmed framework diagnosis. Standalone verification reported only expected validation/authorization responses, with no corresponding page error.

The [screenshot index](evidence/SCREENSHOTS.md) links exact-width full-page captures, validation/retry/saved receipt states, synthetic approved contact/program layouts, editor publication and final standalone full-window/full-page views. captures.json records actual image dimensions and times. Retained legacy desktop/full-page evidence for every known source page remains available; Contact/Courses were successfully fetched again this phase, so no replacement source screenshot was needed to read them.

All populated content is explicitly synthetic in isolated retained test databases; it does not approve a real college offering, address, pin, office hours or phone. Normal working data has no approved contact channels/current programs. Source phone/email/address/degree/affiliation observations remain in OLD_SITE_AUDIT.md and NEEDS_COLLEGE_CONFIRMATION.md. Fixture accounts are disabled after browser tests; data and files are retained. No hosted CI or deployment is claimed. Source and lockfile dependency versions are unchanged; only scripts/configuration were added.

## Exact source/config/document inventory

Paths are relative to C:/Users/IT/Desktop/Scott College. next-env.d.ts is generated by Next and is not an authored change. Evidence files are separately enumerated in captures.json.

```text
.github/workflows/ci.yml
AGENTS.md
PROJECT_BRIEF.md
README.md
package.json
apps/web/.env.example
apps/web/package.json
apps/web/playwright.contact-programs.config.ts
apps/web/scripts/retry-email.ts
apps/web/scripts/verify-contact-programs.ts
apps/web/scripts/verify-contact-outage.ts
apps/web/src/app/(articles)/[section]/[slug]/page.tsx
apps/web/src/app/(editor)/studio/programs/page.tsx
apps/web/src/app/(editor)/studio/programs/new/page.tsx
apps/web/src/app/(editor)/studio/programs/[id]/page.tsx
apps/web/src/app/(site)/academics/page.tsx
apps/web/src/app/(site)/contact/page.tsx
apps/web/src/app/api/contact/route.ts
apps/web/src/app/api/programs/route.ts
apps/web/src/app/api/editor/programs/route.ts
apps/web/src/app/api/editor/programs/[id]/route.ts
apps/web/src/app/globals.css
apps/web/src/app/layout.tsx
apps/web/src/app/robots.ts
apps/web/src/components/sections/inquiry-form.tsx
apps/web/src/components/sections/program-card.tsx
apps/web/src/components/sections/program-editor.tsx
apps/web/src/components/sections/studio-tools.tsx
apps/web/src/lib/content/contracts.ts
apps/web/src/lib/content/programs.ts
apps/web/src/lib/email/index.ts
apps/web/src/lib/env.ts
apps/web/src/lib/seo/indexing.ts
apps/web/src/lib/seo/indexing-policy.ts
apps/web/src/lib/validation/index.ts
apps/web/src/models/index.ts
apps/web/src/repositories/programs.ts
apps/web/src/repositories/public-site.ts
apps/web/src/repositories/sitemap.ts
apps/web/src/services/contact-delivery.ts
apps/web/src/services/program-editor.ts
apps/web/src/services/submissions.ts
apps/web/tests/contact-programs-e2e/contact-programs.spec.ts
apps/web/tests/integration/contact-programs.test.ts
apps/web/tests/integration/news-about.test.ts
apps/web/tests/integration/public-content.test.ts
apps/web/tests/unit/contact-programs.test.ts
docs/DATA_MODEL.md
docs/DECISIONS.md
docs/EDITORIAL_CONTENT.md
docs/NEEDS_COLLEGE_CONFIRMATION.md
docs/OLD_SITE_AUDIT.md
docs/PHASE_09_10_VALIDATION.md
docs/evidence/SCREENSHOTS.md
```

## Remaining prerequisites and next phase

Final teardown stopped the owned development/production/outage servers, MongoDB and Mailpit. A listener check confirmed no temporary services on ports 3000, 3100, 3200, 3300, 3400, 27018, 1025 or 8025. Test databases, synthetic inquiries/emails and fixture media were preserved. The final inventory check verified 54 source/config/document paths and 136 screenshot links. No Git commit, remote operation, hosted CI or deployment was performed.

College confirmation is still required for current contact channels, exact address spelling, campus coordinates/hours, active offerings, subjects/combinations, duration/eligibility, awarding affiliation, intake, scholarship statements, asset rights and applicable consent. Confirm privacy/retention/editor access and production SMTP/delivery handling before eventual launch. Do not enable indexing without domain approval. No real source form was submitted and no source asset imported. Prompt 11 is next; its full individual program template has not been started.
