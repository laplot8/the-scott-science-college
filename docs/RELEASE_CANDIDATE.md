# Scott Science College — local release candidate

Current Master Prompt03 maintenance: see [validation](MASTER_PROMPT_03_VALIDATION.md), [exact files](MASTER_PROMPT_03_FILES.md) and [screenshots](evidence/master-03/SCREENSHOTS.md). Same app/data/gates. Live consent-checked image resizing, targeted shell/home queries, accessible recovery/confirmation/editor changes and enlarged-text navigation are verified. Functional/build/CI policy pass locally; final performance comparison is inconclusive because independent empty-page CPU calibration deteriorated. Stable-host performance, real assistive technology, hosted CI/Docker and deployment/institutional gates remain outstanding. Review4500 and owner3000 are retained; no live launch is authorized.

Current16 October2026 Master Prompt02 engineering: [actual validation](ENGINEERING_02_VALIDATION.md), [exact files](ENGINEERING_02_FILES.md), [screenshots](evidence/engineering-02/SCREENSHOTS.md). This supersedes earlier UI/check measurements below. Same source-approved local candidate, all data/permission/intake/legal/indexing/launch gates retained. Owner3000 remains available; production review4500 uses a separate build directory. No production deployment or institutional signoff occurred.

Latest16 October2026: premium redesign follows source maintenance in this same app. See [current validation](REDESIGN_VALIDATION.md), [changed files](REDESIGN_FILES.md) and [actual before/after comparisons](evidence/redesign/SCREENSHOTS.md). Prior ZIP/performance figures below remain dated snapshots. All owner/institutional readiness and exact deployment gates remain in force.

Current maintenance: owner-authorized real-site content/logo/photos are now integrated. See [source migration report](SOURCE_WEBSITE_IMPLEMENTATION_REPORT.md) and [current validation](SOURCE_MIGRATION_VALIDATION.md). Earlier zero-content observations and performance/capture figures below describe the dated phase23–25 snapshot. Remaining factual/legal/intake/production launch gates still apply.

Prompts 00–25, 15 October 2026. This is a local review candidate for the existing public website and its secured editorial tools. **Production launch is not approved. ERP remains out of scope.** Ready-to-run code and local evidence do not approve institutional facts, legal wording, media rights, real intake or production integrations. Read the current phase25 validation before treating a row as accepted.

## Architecture

```mermaid
flowchart LR
  Visitor[Public visitor] --> Next[Next App Router website + Route Handlers]
  Editor[Authorized website editor] --> Session[Hashed credentials / opaque expiring sessions]
  Session --> Roles[Live WebsiteAdmin / WebsiteEditor + confidential capabilities]
  Roles --> Studio[Website studio desks]
  Studio --> Next
  Next --> Contracts[Strict schemas / origins / rates / safe DTOs]
  Contracts --> Mongo[(MongoDB editorial records / private submissions / audit / outbox)]
  Contracts --> Media[Approval checked public media]
  Contracts --> Scanner[Private file validation + production antivirus]
  Mongo --> Mail[Durable SMTP delivery / retry]
  Mail --> Local[Local Mailpit capture]
  Mail -. approved deployment only .-> SMTP[Production SMTP]
```

Feature contracts, services and repositories remain server-only where appropriate; Next supplies the backend without a separate Express process. Stable configuration and design tokens live in code; dynamic editorial/submission data lives in MongoDB. Public renderers use approval/consent/rights/dates/expiry filters and request-scoped caching. Private DTOs minimize disclosure and use no-store. No result lookup, student/teacher/clerk/principal ERP, attendance, payroll, fee accounts, payment integration or AI agent is present.

MongoDB models: NewsArticle, NewsCategory, Notice (legacy), GalleryAlbum, GalleryItem, Program, FacultyProfile, Vacancy, ContactInquiry, SupportTicket, JobApplication, AdmissionApplication, AdmissionChallenge, AdmissionTrackingSession, SupportSession, SiteSetting, WebsiteRecord, EditorialUser, EditorialSession, EditorialAudit, PrivateAccessAudit, AssetRecord and RateBucket. Models use additive indexes/timestamps; private fields are selected out by default and protected at the API boundary. Existing data was not dropped or migrated destructively.

## Route and feature status

| Feature/routes                                          | Local status                                                                                                                  | Launch dependency                                                                          |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `/`, `/about`                                           | PASS — shared shell, factual gates, real links, truthful empty states                                                         | Real facts/logo/campus media approval                                                      |
| `/news`, `/news/[slug]`                                 | PASS — search/type/category, safe rich content, approved media/social, private preview, review/schedule/archive               | Actual approved college news and rights                                                    |
| `/gallery`, `/gallery/[slug]`                           | PASS — current approved albums/photos, filters, pagination, keyboard/swipe lightbox                                           | Authentic media and student/rights consent                                                 |
| `/academics`, `/academics/[slug]`                       | PASS — verified programs/details, relevant inquiry routes, Course/Breadcrumb schema                                           | Confirm actual offerings/eligibility/affiliation                                           |
| `/admissions`, `/admissions/apply`, `/admissions/track` | PASS local workflows — policy/program gated form, persisted idempotent receipt, browser-bound email code/status               | **PENDING real intake approval; disabled ordinarily**                                      |
| `/faculty`                                              | PASS — visibility/current appointment/consent/rights/search/leadership                                                        | 23 legacy observations remain private drafts; real staff review                            |
| `/careers`, `/careers/[slug]`                           | PASS — current vacancies and private CV applications/audited staff download                                                   | Real authorized vacancies and retention/scanning                                           |
| `/contact`                                              | PASS — private inquiry persistence, queued/retried notification + acknowledgment, approved channels/map targets               | Verified contact/collection/SMTP approval                                                  |
| `/report-a-problem`, `/report-a-problem/follow-up`      | PASS — website categories, private upload/history/assignment/reply and signed email link/session                              | Institutional confidential-channel/retention and external SMTP/scanner                     |
| `/faq`                                                  | PASS — approved-data categories/search/no-JS accordion/deep links                                                             | Reviewed answers; no invented benefits or claims                                           |
| `/privacy`, `/terms`                                    | PASS code/review gates — editable/recoverable, TOC/print/confirmed dates; production pending state                            | **PENDING institutional legal/management signoff**                                         |
| `/studio` and content/account/private desks             | PASS — live website roles/capabilities, manual save/review/publish/CAS/archive, metadata audit, password/session invalidation | Bootstrap real operator accounts privately; no default credentials                         |
| 404/error/loading/offline/retry                         | PASS — consistent shared patterns, actual error recovery/outage tests                                                         | Real hosting behavior still needs staging verification                                     |
| robots/sitemap/metadata/redirects                       | PASS local logic — published/current-only, noindex private/query/local, exact legacy mappings                                 | **PENDING owner www/apex/canonical and indexing approval**                                 |
| Local MongoDB→SMTP→Mailpit                              | PASS — tested success and real service outage/recovery                                                                        | External delivery **PENDING**                                                              |
| CI/containers/CD                                        | PASS configuration/static checks; frozen install and job commands tested locally                                              | Hosted CI/Docker **PENDING**; production CD **DISABLED**                                   |
| Security                                                | PASS tested controls; known dev-only advisory explicitly triaged                                                              | Advisory recheck/patch, production infrastructure and independent review                   |
| Performance/accessibility                               | PASS scoped automated evidence; limitations explicit                                                                          | Mobile lab LCP slightly over target, field p75/INP absent; human assistive testing pending |

API routes are grouped under `/api/news`, `/api/gallery`, `/api/programs`, `/api/faculty`, `/api/careers`, `/api/contact`, `/api/admissions`, `/api/support`, `/api/media`, `/api/auth` and restricted `/api/editor/*`. Generic public upload is deliberately refused. Existing read-only 404/private states are intentional access/approval behavior, not dead destinations. The final inventory includes the complete source route list, not invented dynamic slugs.

## Evidence and owner handover

- [Test report](TEST_REPORT.md), [checked-in matrix](../apps/web/tests/MATRIX.md), [phase23](PHASE_23_VALIDATION.md), [phase24](PHASE_24_VALIDATION.md), final phase25/batch report.
- [SEO](SEO_AUDIT.md), [accessibility](ACCESSIBILITY_REPORT.md), [actual Lighthouse](PERFORMANCE_REPORT.md), [redirect map](REDIRECTS.md).
- [Security/known advisory](SECURITY_CHECKLIST.md), [CI details](CI_OPERATIONS.md), [deployment gates/secrets/rollback](DEPLOYMENT_READINESS.md).
- [Studio roles/content approval/demo/retention](WEBSITE_STUDIO.md), [private workflow operation](PRIVATE_SUBMISSION_WORKFLOWS.md), [local startup/backup/restore](LOCAL_OPERATIONS.md).
- Source/media rights: `content/source-manifest.json`, `content/website-authored-assets.json`, existing content/people approval registers and `docs/NEEDS_COLLEGE_CONFIRMATION.md`. Public availability is not reuse/consent approval. No legacy photo was silently replaced by stock imagery.
- Actual responsive captures and sanitized file/hash indexes are linked from the final batch report; populated screenshots use explicitly synthetic isolated records. Ordinary content stays truthful/unapproved. No real private submission is packaged.

Owner sequence: review the local app and this evidence; approve/correct college facts, domain, branding, media and collection/legal policies; nominate real website/confidential operators; prepare the actual protected staging target, SMTP/scanner/backups and run Docker/hosted CI/restore/human accessibility checks; then **approve readiness before any production launch**. After readiness is approved, separately authorize the exact deployment/DNS action. This candidate itself performs neither.
