# Website Data Model

## Individual programs and Admissions overview (Prompts 11/12)

Program adds structure (plain text, 2,000 chars), studyGoals (12×300), pathways (12×500), facilities (12×300), accreditation (500) and faqs (up to 12 question/answer pairs, 200/1,200 chars). Defaults preserve older records with blank optional details. Publication, rights/consent, source evidence, effective release and normalized deduplication gates remain shared by list/detail/Home/sitemap and social images. Private evidence is removed from public DTOs. No automatic legacy approval or destructive migration is performed.

SiteSetting enables optimistic concurrency. The `admissions` value contract has status unknown/open/closed, verifiedUntil, optional opensAt/closesAt, approved narrative/eligibility/process/documents/response/guardian/scholarship/FAQ content and optional approved media. Source references remain private. Only an Admin-confirmed, sourced, nonexpired setting is publicly usable; ordinary edits clear approvedAt/approvedBy and needsVerification becomes true. Verification expiry withholds all setting claims. Programs are resolved independently through the approved Program repository; they are never an arbitrary CMS string list.

The existing AdmissionApplication collection is preserved. This phase does not expand applicant PII or process partial applications. Full form/acknowledgment/secure tracking contracts remain future Prompts 13/14. The current API rejects intake regardless of an open content setting, until that full workflow is implemented. Availability pages are noindex and contain no personalized status/PII. Test databases and synthetic contact receipts are retained; no database is erased.

All models use server-only Mongoose reuse and shared connection pooling. Editorial publishing states are draft/review/published/archived, with slug uniqueness, timestamps, SEO and approval/verification fields. Publication validation refuses unverified or development-only records. Public repository filters independently exclude them. No institutional editorial seeds are approved yet.

Prompts 05/06 add optimistic concurrency to editorial models; NewsArticle type, featured/pinned flags, expiry, cover caption and private sourceReference; a named weighted title/excerpt/body text index plus type/category/date indexes; NewsCategory sourceReference; FacultyProfile leadershipGroup, appointmentYear and sourceReference; and SiteSetting approvedBy. About's strict approved `aboutContent` value contract lives in `src/lib/content/about.ts`. No new collection, destructive migration or automatic approval is introduced. News updates use version-checked saves and clear approval on ordinary edits; DELETE archives. Exact public/private contracts and review rules are in `EDITORIAL_CONTENT.md`.

| Collection model     | Purpose / relations                                                                    | Main indexes / sensitivity                                                          |
| -------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| NewsArticle          | Plain editorial body/excerpt, NewsCategory and AssetRecord references                  | Unique slug; publication state/date                                                 |
| NewsCategory         | Approved news grouping                                                                 | Unique slug; publication state                                                      |
| Notice               | Public-only notice with expiry                                                         | Unique slug; publication state/date                                                 |
| GalleryAlbum         | Captioned event grouping and event date                                                | Unique slug; publication state/date                                                 |
| GalleryItem          | Album + AssetRecord, caption/alt and ordering                                          | Unique slug; publication state/date; rights/consent review required before use      |
| Program              | Description, subjects, eligibility, duration, affiliation, admissions flag             | Unique slug; publication state/date; no inferred awarding rights                    |
| FacultyProfile       | Biography, position, qualifications, optional AssetRecord and consent flag             | Unique slug; publication state/date; consent-sensitive                              |
| Vacancy              | Description, requirements, closesAt                                                    | Unique slug; publication state/date                                                 |
| ContactInquiry       | Website inquiry, consent, generated reference, notification state                      | Unique reference/idempotency/fingerprint; status/date; personal fields select:false |
| SupportTicket        | Inquiry plus issue category and same-site page path                                    | Same protected submission indexes                                                   |
| AdmissionApplication | Minimal contact/consent + Program; intentionally excludes identity, religion and marks | Same protected submission indexes; intake disabled until approved                   |
| SiteSetting          | Dynamic editorial settings such as approved admission intake                           | Unique key; approval flag/date; no secrets stored here                              |
| EditorialUser        | Website Admin/Editor identity, enabled flag, salted scrypt password hash               | Unique email; password excluded from normal queries                                 |
| AssetRecord          | Source, dimensions, retrieval/byte hash, rights/consent, alt and approver              | Unique sparse SHA-256; no source bytes imported without permission                  |
| EditorialSession     | Opaque token digest, user reference, expiry                                            | Unique token digest; expiry TTL; revoked on logout                                  |
| RateBucket           | HMAC identity/window key, atomic count, expiry                                         | Unique key and TTL; no raw IP/email stored                                          |

Extra models EditorialSession and RateBucket support authentication and shared rate limits. No ERP identities or academic records exist. Editorial APIs expose only allowlisted editorial collections and draft fields; personal submission collections are never included. Lists use bounded pagination and a deterministic date/_id sort. Production uses the explicit index setup script rather than automatic indexing.

Archival is meaningful for editorial content and submission workflow status. No blanket soft-delete fields or destructive migration are introduced. Test databases are isolated and retained. The original foundation exposed draft creation; the current News/Gallery workflows below add permission-checked media resolution and explicit Admin publication review.

## Contact and program additions (Prompts 09/10)

ContactInquiry adds category (general/admissions/programs/visit/other), private subject, acknowledgmentStatus/acknowledgmentSentAt and a private bounded delivery lease. Existing notificationStatus tracks only the college-inbox leg. Name/email/phone/message/subject and idempotency evidence remain excluded from ordinary reads. Website honeypot content is validated and discarded rather than stored. Timestamps/status/idempotency/fingerprint indexes remain. A reference-only receipt is delivered separately from the inbox notification; delivery retries preserve the same inquiry.

Program adds verified category (Intermediate/Associate/Undergraduate), summary, combinations, intakeStatus, ordering, assetId/caption, sourceReference and a normalized dedupeKey. Slug and sparse dedupeKey uniqueness prevent duplicate records; public reads additionally deduplicate older titles. A category/order index supports curation. Existing description, duration, eligibility, subjects, affiliation and SEO are retained. Draft edits use optimistic versions, clear approval and synchronize admissionsOpen with the verified intakeStatus. Full publication requires an effective release, source, category and Admin confirmation. Home, list, minimal detail and sitemap share the same approved repository.

publicContact setting gains validated officeHours and optional latitude/longitude. Its approving ObjectId is required. No source map pin/hours are invented. academicsContent supports an optional approved scholarship note with private sourceReferences. No destructive migration or automatic legacy approval is introduced. The existing additive index setup applies the new indexes; pre-existing duplicates require owner review before uniqueness is installed.

## Article and Gallery additions (Prompts 07/08)

NewsArticle adds a validated `richBody` block array, authorLabel/authorKind and contentUpdatedAt. Its plain body remains the text-search representation. The service validates rich blocks/dependencies before review/publication; public rendering independently resolves only permitted local media. Actual content edits, rather than administrative saves, determine public freshness. Existing plain articles are compatible.

GalleryAlbum adds category and sourceReference. GalleryItem adds sourceReference and a unique albumId+assetId index, plus an album/publication/sort/_id index. Public photos require approved effective album and photo records; Admin publication checks descriptive labels, source evidence and approved image availability. No record is relabelled or automatically approved. Deploy the additive indexes through the existing index setup; resolve any pre-existing duplicate data with the owner before adding the uniqueness constraint.

AssetRecord adds mediaKind (image/video/captions), mimeType, credit, attributionRequired, hasAudio and optional blurDataURL. Bytes live in `apps/web/.local/media`, outside public; only the approval-checked API serves them. SHA-256 and supported signatures protect against changed bytes, while rights/approver/consent and required-credit gates protect the editorial boundary. The filename/hash and source/reviewer evidence are private; public DTOs contain a media URL, alt, dimensions and approved credit/blur only. See EDITORIAL_CONTENT.md for limits and workflow. No destructive migration, real photo import or new upload feature is included.

## Public presentation additions (Prompts 03/04)

FacultyProfile adds homeIntroduction (Boolean, default false). It must be explicitly enabled together with publication, factual approval and consent for a Home leadership introduction. No destructive migration or existing record update is required.

Approved settings publicContact, homeContent and organization use the validated public value contracts documented in DESIGN_SYSTEM.md. No secret, private submission, personal profile contact or unapproved source claim is exposed through their public DTOs. Image display also requires reviewed rights, approving editor, applicable consent, a safe local filename, alt text and valid integer dimensions. Tests create approved synthetic editorial fixtures only inside isolated scott_public_test databases; the actual app receives no published seed content.
