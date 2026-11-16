# THE SCOTT SCIENCE COLLEGE — PREMIUM PUBLIC WEBSITE REBUILD

## Agent-ready, sequential prompts | Version 1.0 | October 2026

**Usage:** Give Prompt 00 to your coding agent first and ask it to save it as `PROJECT_BRIEF.md` plus `AGENTS.md` in the repository. Then run Prompts 01–25 **one at a time** in the order listed. Each stage must retain the full previous context, modify the existing repo (never start another app), run its acceptance checks, and report actual test output. Approve each stage before continuing. These are implementation prompts, not claims that the website is already built.

**Project scope:** New public-facing site for The Scott Science College, Pakistan. **NO student/teacher/clerk/principal ERP portal, attendance, salary, fee ledgers, private examination data, or AI agent in this project.** Website-only secured editorial tools for updating news, gallery, public programs, notices and handling website inquiries are in scope. Local development first; infrastructure suitable for CI/CD and a later deployment.

**Historical site to inspect:** `https://www.scott.edu.pk/` (canonical domain to be confirmed with domain owner) and existing page paths including `/index/aboutus`, `/index/courses`, `/index/faculties`, `/index/gallery`, `/index/contactus`, `/index/admission`, `/index/career`, `/index/result`. The old site currently displays admission info, founders, some faculty information, academic programs, photographs, a gallery, contact details and several placeholder-looking content areas. Everything must be re-verified; do not repeat unverified claims. Source: original website itself.

**Suggested information architecture:** Primary navigation: Home `/`, About `/about`, Academics `/academics`, Admissions `/admissions`, News `/news`, Gallery `/gallery`, Contact `/contact`. Additional: `/academics/[slug]`, `/news/[slug]`, `/faculty`, `/careers`, `/careers/[slug]` if listings exist, `/admissions/apply`, `/admissions/track`, `/report-a-problem`, `/faq`, `/privacy`, `/terms`. System: `not-found`, `error`, `loading`, user-friendly 500, sitemap, robots, OG imagery, maintenance state as appropriate. Secured internal _website CMS_ (not college ERP): `/studio` or equivalent with admin/editor authorization and noindex.

---

## PROMPT 00 — GLOBAL PROJECT CHARTER AND NON-NEGOTIABLE RULES (SEND FIRST)

Act as a staff-level full-stack engineer, exceptional higher-education website UX designer, accessibility specialist, technical SEO lead, DevOps engineer, security reviewer and QA lead. Rebuild The Scott Science College public website from scratch to a premium institutional standard. Prioritize truthful content, authentic assets, functionality, maintainability and measurable quality above visual tricks. Design a premium LIGHT theme with editorial composition, excellent spacing, typography, consistent colors, meaningful imagery and restrained motion. Do not copy the existing site's outdated layouts or generic template mistakes.

STACK DECISION (unless a demonstrably incompatible constraint arises): Next.js App Router (latest stable, non-canary), strict TypeScript, Node.js current active LTS, pnpm, Tailwind CSS, shadcn/ui + Radix primitives, Lucide icons, Motion where justified, React Hook Form + Zod, MongoDB + Mongoose, Next.js Route Handlers/server actions as appropriate, secure website-editor authentication, SMTP with a local Mailpit sink, Vitest, React Testing Library, Playwright, ESLint, Prettier, GitHub Actions and Docker Compose. **Do not add a separate Express server now**: Next.js can implement the public website backend; explain in the README why. MongoDB stores dynamic editorial data, inquiry/issue/admission submissions and editorial settings; use code/config for stable constants. If no dependency version is compatible, choose the latest compatible stable set and record the choice.

CRITICAL SCOPE: Implement only the public website and website editorial CMS. Never build college ERP roles or screens. Do not show mock student results. Leave a clean extension point for future portal integration, not a fake portal login. No outside payment integrations in this phase.

NON-NEGOTIABLE ENGINEERING RULES:

1. Every visible button/link/form must have a real and tested outcome. No dead links, nonfunctional carousels, placeholder UI, fake submissions, `href="#"` substitutes or silently swallowed errors. If a functionality requires external service credentials, supply a fully working LOCAL substitute, honest configuration instructions and a clearly disclosed production dependency. Do not claim external delivery if only tested against Mailpit.
2. Mobile first; test viewports at ~360/390, 768, 1024 and 1440 pixels. No horizontal overflow. Keyboard access, good focus states, semantic HTML, reduced-motion accommodations; target WCAG 2.2 AA.
3. Server-side input validation on all mutations, allowlists, sanitized rendering, URL/file validation, rate limiting, file restrictions, secure session cookies, CSRF protection where relevant, error logging with no leaked secrets, `.env.example`; never commit real credentials or PII.
4. Consistent design tokens: colors, typography, spacing, radius, shadows, surfaces, buttons, forms, errors, page hero, cards, navigation, footer, breadcrumbs, skeletons, toast, dialog, empty state and not-found views. Use ONE central component system; do not individually reinvent components per page.
5. Each page has unique SEO title/description, one H1, sensible headings, canonical, Open Graph and Twitter metadata, sitemap inclusion, robots behavior, meaningful image alt text, internal links, structured data only when accurate. Public editorial pages SSR/SSG/ISR or appropriate current Next.js caching—not client-side-only pages. No fabricated SEO rankings.
6. Asset sourcing: inspect the live college website and its referenced image files. Download only assets that are genuinely available and licensed/authorized for this project; record URL, date, filename, dimensions and rights/approval status in `content/source-manifest.json` or CSV. Keep original logos undistorted, never redraw or hallucinate them. Respect site robots/policies and sensible request rates; if rights or image availability are uncertain, mark as pending instead of silently substituting stock pictures. Do not expose photos/student names without approved consent. Provide a human-review list for unverifiable claims/assets.
7. Source verification: verify institutional founding year (existing About text says operations started in 2020 while another heading claims `10+ years`), affiliations, faculty membership/qualifications, degrees offered, scholarships, active admissions, addresses, phone and email. Never invent student statistics, honors, ratings, testimonials, deadlines, achievements or news. Unknown facts must be represented as `needsVerification` in internal editorial data and withheld from public claims until approved.
8. Keep the repository clean: feature-oriented modules, no duplicated components, no `any` without documented exception, environment-specific config, indexes and timestamps in MongoDB, request/response contracts, centralized errors, structured logging. Never run destructive migrations or erase DB content without explicit approval.
9. Each prompt is a single execution phase. First inspect the existing repository and plan modifications; then implement; then run validation/build/tests; then summarize exact changed files, screenshots if browser tools exist, commands/results, known blockers and next recommended phase. Stop if a blocking error remains; do not move to the next prompt automatically.
10. Completion only means verifiably passing acceptance checks, not self-assessment or claims of '100%'. Add regression tests for bugs fixed, and do not leave `TODO` in user-facing critical flows.

BRAND DIRECTION: Elegant academic/trustworthy tone, LIGHT theme, white/off-white surfaces, deep academic navy for headings, restrained blue accent and subtle warm gold detailing only if compatible with the verified official logo. Use accessible contrast, editorial type hierarchy, a strong sans-serif (for example Geist/Inter) with graceful Urdu support if enabled. Large clear navigation, precise form states, generous whitespace, beautiful but controlled cards, optimized legitimate campus photography. Avoid neon/glassmorphism overload and huge hero animations.

DELIVERABLE: Create `AGENTS.md` and `docs/DECISIONS.md` capturing all above requirements and require every subsequent task to follow them. Confirm understanding with a practical execution plan before coding, then await Prompt 01.

ACCEPTANCE: Project charter and scope are written; agent has not implemented unapproved ERP work.

---

---

## PROMPT 01 — LIVE WEBSITE RECONNAISSANCE, CONTENT & ASSET AUDIT

Read `AGENTS.md`. Open and investigate `https://www.scott.edu.pk/` and its available public internal pages (including old `/index/...` routes). Capture a structured inventory: URL, label, page purpose, section order, page links, forms/fields, source copy, available images (actual URL + dimensions if obtainable), logos, original contact details, navigation, accessibility observations, misleading/duplicate content, SEO tags, responsive behavior and content requiring confirmation. Follow internal links, but do not submit real applications, contact messages or tests to the live site. Do not attempt to access non-public content.

Create `docs/OLD_SITE_AUDIT.md`, `docs/CONTENT_MATRIX.md`, `docs/ASSET_REGISTER.md`, `docs/REDIRECTS.md`. Inspect at least Home, About, Courses/Programs, Faculty, Gallery, Contact, Admission, Career, Results. Identify content gaps and legacy mistakes: repeated program listings, placeholder-like gallery labels (`Supports`, `supports1`, `asd`), incomplete faculty biographies, apparently unrelated 2019 result table and founding-year inconsistency. Check canonical-domain choice (`www` versus apex) and old navigation targets. Where a page or resource is inaccessible, explicitly say 'not verified'; do not invent analysis.

Download eligible authorized public-site images to `apps/web/public/media/legacy/` using descriptive and deterministic filenames after verifying usage permission. Preserve raw copies, optionally create optimized derivatives, avoid duplicate assets via hashes. Keep an attribution/source/permission manifest. Treat faculty and student photos as consent-sensitive. If direct download is impossible, record a pending asset request; don't fabricate 'real campus' imagery. Use retrieved content as reference and professionally rewrite grammar but do not change factual meaning without review.

Deliver an improved sitemap and URL mapping. Mark old result lookup out of scope: show a clearly worded 'Student results available through official channels; online portal coming later' only if approved—no fabricated marks, no sensitive student data. Make explicit list `docs/NEEDS_COLLEGE_CONFIRMATION.md` for all unverified facts, images and approvals.

ACCEPTANCE: All accessible pages reviewed; asset inventory exists; no unsupported claims presented as verified; proposed sitemap and redirect map are complete; a clear blockers list exists.

---

---

## PROMPT 02 — REPOSITORY, DEVELOPMENT ENVIRONMENT, DATA MODEL & BASE BACKEND

Read project rules and approved audit. Scaffold one maintainable Next.js App Router TypeScript web project, with optional `packages/` shared modules only if useful. Do not add unnecessary separate Express services. Set up pnpm lockfile, Node engine constraints, formatting, lint, typecheck, testing configuration, Docker Compose for MongoDB and Mailpit, and copyable `.env.example`. Document separate commands for local host Node development and all-Docker development. No external paid dependency required for the local happy path.

Prefer layout:

- `src/app/(site)/` public pages
- `src/app/(editor)/studio/` secured website-only editorial tools
- `src/app/api/` API route handlers
- `src/components/ui`, `src/components/layout`, `src/components/sections`, `src/components/feedback`
- `src/lib/db`, `src/lib/auth`, `src/lib/validation`, `src/lib/email`, `src/lib/media`, `src/lib/seo`, `src/lib/errors`, `src/lib/logging`
- `src/models`, `src/services`, `src/repositories`, `src/types`, `src/content`
- `tests/unit`, `tests/integration`, `tests/e2e`; `docs/`, `scripts/`

Implement MongoDB connection pooling, correct Mongoose server-only model reuse, environment validation on boot, DB indexes and seed script. Data models: NewsArticle, NewsCategory, Notice (public only), GalleryAlbum, GalleryItem, Program, FacultyProfile, Vacancy, ContactInquiry, SupportTicket, AdmissionApplication, SiteSetting, EditorialUser, AssetRecord. Add publishing states (`draft/review/published/archived` where meaningful), slugs, SEO fields, timestamps and soft-delete or archival only where justified. Protect PII in application/ticket/inquiry collections; avoid caching sensitive APIs; redact logs.

Backend response contract: consistent success and error envelope, standard error codes, request ID, field validation errors; safe error boundaries for DB outages, duplicate submissions and unsupported uploads. Rate limit public mutations with a reasonable local strategy and document its production trade-offs. Add idempotency or reliable deduplication for critical form submissions, pagination and indexes. Seed accurate approved editorial data only; clearly flag sample/dummy data **for development only** and ensure it never appears as real institutional news or achievements.

Implement shared email templates and `Mailpit` SMTP so notifications demonstrably send and can be opened locally. Protect editorial endpoints via secure login with hashed passwords, rate limiting and least-privilege Admin/Editor roles limited to content work. `studio` is NOT a school ERP portal.

ACCEPTANCE: `pnpm install`, `pnpm dev`, `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` work; DB runs locally; a health endpoint confirms app and DB health appropriately; Mailpit captures a test email; no secrets are committed; README includes setup.

---

---

## PROMPT 03 — GLOBAL DESIGN SYSTEM, SHELL, NAVIGATION & ALL SHARED STATES

Build the website's distinctive premium LIGHT visual design system from `AGENTS.md`. Study existing official branding; if unavailable create adaptable tokens and request final brand signoff rather than inventing a permanent logo. Implement responsive header with mobile drawer, optional discreet verified announcement bar, navigation dropdown for Academics, clearly marked admission CTA, correct active route indicator, global footer with verified address/phone/email, social links only if real, accessible skip link, breadcrumbs, persistent feedback access, and responsive containers/grids.

Create reusable semantic components: Button (primary/secondary/outline/text, sizes, disabled/loading), TextField, Textarea, Select, FileUpload, Checkbox, FormField, Accordion, Tabs, Dialog, AlertDialog, Toast/Sonner, Tooltip, Breadcrumbs, Pagination, Skeleton, EmptyState, ErrorState, RetryPanel, NewsCard, ProgramCard, PersonCard, GalleryCard, NoticeBanner, SectionHeading, FeatureCard, Badge, AccessibleLightbox, ImageWrapper, SectionContainer. Each needs documented variants, focus/error/hover/active/disabled states, and dark-on-light contrast (no mandatory dark theme).

Provide custom styles and functional pages or components for `not-found.tsx`, `error.tsx`, `global-error.tsx`, route-level `loading.tsx` where relevant, form submission pending/success/error, empty lists, timeouts, not-authorized for editors, offline failure where appropriate, and `robots`-excluded staff screens. Create a shared client-side notification/toast system, not a decorative dummy bell; a public site notice center may contain only published public notices. Reserve private user notifications for future portal. Design meaningful image fallbacks and visible retry actions. No infinite animations, inaccessible carousels or layout shift.

Document spacing scale, type sizes, breakpoints, elevation, motion durations, content widths, hover states and example usage in `docs/DESIGN_SYSTEM.md`. Prefer keyboard-friendly navigation and no mixed icon libraries.

ACCEPTANCE: Shared shell used by all pages; mobile menu opens/closes with keyboard and Escape, focus returns correctly; navigational links resolve; WCAG checks on representative components; 404 and error views demonstrably render; screenshots at multiple widths reviewed.

---

---

## PROMPT 04 — HOME PAGE `/`

Build an exceptional homepage tailored to The Scott Science College—NOT a recycled education template. Establish a strong institutional first impression within 5 seconds. Use authorized campus imagery sourced from the old site with factual copy; if hero imagery is pending approval, use an honest, elegant temporary graphic treatment, not a fake college photo.

Sections in editorial order: 1) verified public announcement strip (dismissible + proper focus); 2) striking accessible hero with concise institution-specific headline, background/side photo, 'Explore Programs' and 'Admissions' CTAs; 3) compelling short introduction; 4) evidence-based Why Scott feature cards (faculty, labs/library, scholarships only after confirmation); 5) academic-program highlights drawn from Program collection; 6) campus life/gallery photo storytelling; 7) director/founder introduction drawn from verified profiles; 8) latest news/announcements from MongoDB; 9) transparent admissions CTA; 10) helpful FAQ preview; 11) clean contact/location CTA. No fake statistics, testimonials or automatically rotating hero slides.

Interactions: all cards link to real pages; CTA destination exists; announcement dismiss works per session or sensible storage; skeletons when API content is pending; graceful no-news state; responsive image art direction and proper loading priority. Avoid overloading homepage; use editorial pacing, spacing, white surfaces and accent hierarchy. Put real, verified site contact information in footer only from settings.

SEO: unique metadata, verified College/Organization structured data, image OG preview, semantic H1 and descriptive alt text. Testing: navigation, CTA clicks, empty news fallback, responsive checks, accessible headings, Web Vitals instrumentation.

ACCEPTANCE: Homepage is premium at 390px and 1440px; primary CTA and every featured item navigate; no invented statistics or false claims; SSR output contains main content; passes expected automated tests.

---

---

## PROMPT 05 — ABOUT US PAGE `/about`

Create an elegant About page with narrative hierarchy and factual integrity. Reconstruct the college history from verified content. Existing site says operations started in 2020, yet also claims '10+ years'—do not repeat contradictory years. Show 'Founded/Established' only after verification, or use a neutral 'Our Story' title. Include mission, vision, commitments, approved campus photographs and real educational context in Whandoo/Wahndo, Gujranwala (confirm official spelling). Do not invent accreditations, founder quotations, milestones or honors.

Sections: short intro and visual; history/story; mission/vision/values; academic environment and campus facilities; verified board of directors; administrators/coordinators if approved; commitment to students; relevant calls to Academics, Faculty and Contact. Build reusable leadership profiles with qualification/year/role fields rendered only if verified. Do not publish personal phone numbers or emails without authorization. Provide image fallback when approval missing and a limited, curated layout with no blank title fields. Check copy grammar and institutional tone.

SEO: AboutPage and appropriate Organization schema, internal links, valid media captions. Acceptance: facts trace to source/college approval, names and designations render correctly, pages responsive, no incorrect experience counter, user can easily find programs/contact.

---

---

## PROMPT 06 — NEWS & ANNOUNCEMENTS PAGE `/news`

Create a fully functional editorial news hub backed by MongoDB and CMS. News is not just static cards or gallery thumbnails. Build featured story, category filters, full-text/keyword search (safe indexed queries), optional date/archive filters, featured/pinned official notices, pagination, and individual article links. News types: college news, academic announcements, admissions updates, achievements (only verified), events and notices. Support article scheduling and draft/review/published workflow via editor, but only published and effective-date items are visible publicly.

Each card: genuine cover image, category, publication date, short factual excerpt, descriptive title and link. Query parameters encode search/filter/page and survive refresh and browser back. Display clear empty/no-result, error/retry and loading states; never seed fake 'latest news' as an official college announcement. Design a strong editorial layout in the global light design system.

API/CMS requirements: `GET /api/news` with query/limit/page, indexes, published-only enforcement, sanitized slugs, and private protected CRUD endpoints for editor. Support timezone-aware dates. Acceptance: filter/search/pagination functional, draft never leaks, CMS published article appears without code edits, mobile and keyboard navigation work, automated happy-path and failure tests pass.

---

---

## PROMPT 07 — INDIVIDUAL NEWS ARTICLE PAGE `/news/[slug]`

Build one reusable dynamic News detail template. Show headline, category, date, optional author label only if verified, lead image with credit where required, accessible rich text body, accessible links/media, share actions using real Web Share API when supported and copy-URL fallback, related articles, breadcrumbs and back-to-news link. Safe rich-content rendering with a strict allowlist; no raw unsafe HTML; handle embedded media with permissions and responsive aspect ratios. Provide draft/expired/unpublished 404, not internal API leakage.

Unique dynamic metadata, OpenGraph image, canonical, NewsArticle/Article JSON-LD only when valid (author/publisher/date accurate), image alt and structured breadcrumbs. Preview of drafts must require authenticated editor session and be noindex. Add content freshness/edit date if applicable; avoid arbitrary timestamps. Tests: valid slug, invalid slug, unapproved content rejection, direct URL refresh, social meta, mobile images, safe content sanitization.

---

---

## PROMPT 08 — GALLERY PAGE `/gallery`

Create a visually exceptional but fast curated campus gallery using real authorized college photographs. Inspect old gallery photos and group into verified albums such as Farewell, Sports, Welcome Events, Academic Activities or Labs if images actually support those labels. Eliminate old nonsensical labels (`asd`, `WC`, `supports1`) and repeated duplicate files. Every album and image must have proper title, alt, caption, event date when known, attribution/consent status and sorting order.

Features: category tabs and album filtering, responsive aspect-aware masonry/grid, image pagination/load-more if needed, keyboard-operable accessible lightbox with next/previous, close, ESC and focus trap/return; swipe gestures on mobile as progressive enhancement; responsive srcset, blur/fallback, aspect ratio preservation and lazy-loading below the fold. Use static or approved local media during local build but metadata/database from MongoDB CMS. Avoid remote untrusted hotspots and accidental student privacy exposure. Never use generic stock people as real students.

Acceptance: all visible images load; broken media degrades gracefully; filters and lightbox tested by Playwright; no misleading captions; page stays responsive and optimized.

---

---

## PROMPT 09 — CONTACT US PAGE `/contact`

Build a premium, genuinely working contact page. Derive school phone, email and location from verified site settings; old site lists `+92 (55) 6798418`, `scottsc.grw@gmail.com` and Saib Road near Rural Health Center, Wahndo/Whandoo, Tehsil Kamoke, Gujranwala—confirm exact spelling, map coordinates and current validity before publishing. Show click-to-call `tel:`, valid `mailto:`, clearly labeled Google Maps directions and office hours only if supplied by college (do not invent). Make embedded map privacy/performance-conscious (static preview or click-to-load map).

Functional Contact form fields: name, email, optional phone, subject/category, message, privacy acknowledgment, accessible optional anti-spam/honeypot. Validate with Zod client and server, throttle abuse, block injection, provide submission pending, success with reference ID and failure with retry, do not lose message on transient failure. Persist inquiries to MongoDB with timestamps/status, send acknowledgment to sender and notification to configured college inbox via SMTP; verify both in Mailpit locally. Avoid duplicate submissions on repeated clicks. Provide small FAQ/help and a separate 'Report a Problem' link.

API: POST contact route with consistent error responses, secret-free logs and test coverage for valid/invalid/rate-limited/SMTP-down conditions (persist-first and queued/retry policy documented). Set up content and image SEO. Acceptance: a real local form submission appears in MongoDB and Mailpit, statuses work, no fake 'Sent' without persistence, mobile/keyboard accessibility passes.

---

---

## PROMPT 10 — ACADEMICS / PROGRAMS LIST PAGE `/academics`

Create a modern academic-program discovery page. Audit the original course offerings: F.Sc Pre-Medical, F.Sc Pre-Engineering, ICS combinations, FA, FA (IT), ADP Arts, BS Sciences and BS IT/CS/SE appear on the old site. Do not assume all programs are currently offered or which university awards a qualification: require verification. Represent each approved program in MongoDB with title, category, summary, confirmed duration, eligibility, subjects/combinations, board/university affiliation (if confirmed), intake status, hero image, SEO slug and ordering. Missing information is shown as 'Contact admissions for details', not fabricated.

Features: search, category filters (Intermediate, Associate Degree, Undergraduate only if verified), consistent program cards, 'View Details' and 'Ask About Admission' CTAs, scholarship note only if verified. Provide a friendly no-results state and no duplicates. Make SEO pages indexable, SSR text accessible, responsive grid and clear academic information architecture.

Acceptance: filters and links are functional, data comes from approved MongoDB records, editing a program updates listings, status gating works, accessible responsive design and tests pass.

---

---

## PROMPT 11 — INDIVIDUAL PROGRAM PAGE `/academics/[slug]`

Build reusable SEO-friendly dynamic program detail pages for every approved course/degree. Each includes verified overview, study goals, program duration/structure when confirmed, subjects or eligible combinations, entrance criteria, affiliation/accreditation only when verified, career/education pathways expressed generally without promises, facilities that truly support the program, FAQs and a clear admission inquiry CTA which preselects the program. Showcase meaningful authorized photos. Don't list exact fees, seats, scholarship amounts or admission deadlines until published by the college.

Protect unpublished programs; dynamic metadata/canonical/OG, appropriate structured data (e.g., Course where data is truthful and applicable), breadcrumbs, related programs, 404 for invalid slug. Ensure direct URL refresh and caching invalidation work when updated by CMS.

Acceptance: at least all approved currently offered programs have functional dynamic pages, no missing button destinations, correct metadata, working inquiry links, adequate keyboard/mobility testing.

---

---

## PROMPT 12 — ADMISSIONS OVERVIEW PAGE `/admissions`

Read `AGENTS.md` and approved audit. Build a comprehensive, premium public-facing admission overview (NOT student ERP). Begin with a clear college-specific intro using authentic authorized images, then an eligibility/admission-status area, current offerings and verified intake, admissions process stepper, document checklist, program chooser, scholarship information if officially confirmed, admissions FAQs, and 'Apply Online', 'Track Application', 'Ask a Question' CTAs. The original site has a direct large application form; improve it with a clear overview and information architecture instead of copying its oversized form onto the landing page.

All application windows, eligibility requirements, deadlines, fee figures, affiliation and scholarships must be verified by management. If admissions status cannot be verified, display 'Contact admissions to confirm current intake' and route to working contact form; NEVER falsely advertise 'Admissions Open'. Populate program options from published Program records. Give an honest description of what happens after applying, response channels, privacy/guardian consent, and accessibility. Make the landing page fast and SEO-friendly with correct unique metadata and meaningful internal links.

Create helpful states when admissions are closed, open, or not verified, controlled by restricted website CMS settings. Include tests for published versus unavailable programs, all CTA destinations, mobile content hierarchy and structured semantic headings. Do not process payments or build school accounts.

ACCEPTANCE: `/admissions` renders accurate verified public content; the three main actions reach functioning `/admissions/apply`, `/admissions/track`, and contact flows; unavailable admissions are represented truthfully; mobile and keyboard tests pass.

---

## PROMPT 13 — MULTI-STEP ADMISSION FORM `/admissions/apply`

Build a fully functioning, secure and visually exceptional PUBLIC admission application form; this is not a college ERP admin portal. Recreate useful information from the previous website's academic record and program application form without its UX mistakes. Sections should cover applicant identity, guardian/contact details, program/subjects, previous academic record (repeatable rows with exam/board/year/total/obtained), review/consent and submit. Make collection proportionate: CNIC/B-Form, guardian CNIC, gender, religion, birth date or blood group are sensitive or potentially sensitive and must NOT be demanded just because the old site did; require confirmed institutional policy and necessity before enabling them. Use mobile-optimized fields, labels, helper copy, clear progress indication, previous/next buttons, step-specific validation and error summaries.

Validate all data both client- and server-side with shared Zod schemas. Ensure valid Pakistan phone formats and year/date limits, `obtainedMarks <= totalMarks`, approved program-subject combinations, input length constraints. If attachments are approved, build a protected private upload system with MIME + magic-byte checking, server size/count limits, malware-screening plan, inaccessible public URLs and cleanup of orphaned uploads. Ensure keyboard support, rehydration correctness, no loss of filled data when navigating steps, real loading/error/success states, and submission idempotency. Any drafts containing PII must never be stored insecurely in localStorage; secure authenticated draft/resume only if actually implemented.

On final submission: persist to MongoDB, generate a cryptographically unpredictable reference, deliver acknowledgment to locally configured SMTP/Mailpit and display a real receipt state only after a successful database commit. Do not email applicant CNIC, sensitive result attachments or complete applicant record. Add appropriate consent and privacy notice, audit events and retention design. Provide meaningful failure messages and recovery if MongoDB/SMTP fails, avoiding duplicate records on retry. Admin review integration can be added in the website CMS phase, but define required model and workflow now.

ACCEPTANCE: E2E from fill through validation, review, submission, MongoDB persistence, local email and reference; invalid marks and malicious uploads rejected; retries do not create duplicate records; keyboard/mobile accessible; no unapproved PII collection.

---

## PROMPT 14 — SECURE ADMISSION TRACKING `/admissions/track`

Implement a standalone, professional, secure public status-tracking page. The reference generated at `/admissions/apply` must be non-enumerable. Require possession of an independent verified channel (signed email link, short-lived verification token/OTP delivered to applicant email; use Mailpit locally) before showing any status; do not rely on a simple sequential reference or public name/roll-number search. Rate-limit both initiation and verification endpoints, prevent user enumeration with generic wording, use expiration and attempt caps, and do not leak PII, internal notes or attachments.

Show an attractive application status timeline: Received, Under Review, Additional Information Requested, Approved/Declined, with exact statuses controlled by authorized admissions staff in website CMS. Only show applicant-safe details. Provide genuine loading/unknown/expired/verification-error/retry states and easy return to Admissions. For unconfigured production email channels, make local Mailpit work and document the production configuration blocker truthfully; NEVER fabricate a successful email/SMS dispatch.

SEO: noindex and no-cache for personalized tracking; no IDs or tokens in public sitemap or analytics. Protect against brute-force verification, token replay and status access by other applicants. Accessibility: labeled inputs and timer-free, screen-reader friendly status. Tests: authorized status lookup, wrong token, expired token, repeated attempts, unpublished/private fields excluded, CMS status updates reflected and browser navigation.

ACCEPTANCE: applicant can submit and securely track status in local environment, without exposing another applicant's record; no fake results or ERP interface.

---

## PROMPT 15 — FACULTY & LEADERSHIP PAGE `/faculty`

Create a polished Faculty & Academic Leadership directory separate from the school ERP. Use live site's member images/names/qualifications as an initial **unverified import**. Old faculty page contains incomplete role/qualification values and inconsistent or potentially nonofficial email addresses; never publish unverified emails just to fill space. Verify names, current employment, subjects, designations, photo permission and qualifications with college management; hide incomplete confidential fields rather than displaying blank placeholders.

Sections: welcome, academic leadership where appropriate, filterable faculty profiles by verified department/discipline, faculty profile cards with official image/name/designation/specialty (only if confirmed), small note of educational approach and clear CTA to contact institution. Program-specific pages may link to relevant approved faculty profiles. Search optional but must actually work if shown. Provide explicit empty/error/loading states.

Data model and CMS CRUD must allow publish/unpublish and image approval, must not expose private contact fields in public API. Protect unpublished records. Add Person structured data only when data is verified and appropriate. Acceptance: current published profiles are correct, responsive and accessible; nonexistent or unpublished profiles never leak; no user-facing blank fields or fake email addresses.

---

---

## PROMPT 16 — CAREERS LISTING PAGE `/careers`

Rebuild the old generic careers form into an excellent college-focused Careers page: academic/campus work environment intro using verified facts, meaningful recruitment guidance, CMS-backed vacancy list, department/category filtering only if useful and real, clear posting/closing dates, job cards and accessible calls to 'View Vacancy' or 'Apply'. Remove generic 'jobs around the world' copy. No fabricated openings, benefits, salary figures, promises or fake employee testimonials. If no vacancies are open, show a respectful 'No current openings' state plus authorized contact instructions.

Job records must have approved title, category, description summary, campus/location, employment type, verified deadline, publication status and SEO slug. Published/open only in public list; closed/draft jobs never advertised as active. Keep cards responsive and search indexing correct. Link to real detail page at `/careers/[slug]` for each open role, with CMS editors controlling listings. Add loading, empty, error/retry, accessible filters, proper metadata and tests.

ACCEPTANCE: genuine openings display and link correctly; changing vacancy state in CMS removes it from active listings; no openings state works; accessible mobile layout; no fake data.

---

## PROMPT 17 — INDIVIDUAL VACANCY & APPLICATION `/careers/[slug]`

Create a polished, SEO-friendly job detail page for each active, approved vacancy. Sections: role/title, location, department/type, publication and verified deadline, realistic responsibilities, eligibility and qualifications, application steps and a secure relevant Apply form. Only show approved institutional facts. JobPosting JSON-LD only when role is genuinely open and fields meet schema requirements; eliminate closed-job schema and noindex or archive as appropriate. Unknown/closed slug must show correct 404 or archived message, not a fake job.

Application form: name, validated email/phone, relevant experience/qualification summary, optional message, resume upload (PDF/DOCX, file signature and size checked), explicit consent. Store privately in MongoDB/private storage; do not expose resume as a public static URL. Use appropriate upload malware scanning strategy and documented production requirement. Persist submission and send acknowledgement via SMTP/Mailpit locally, with idempotency, anti-spam, rate-limiting, loading/success/error/retry and confidential HR-only CMS access. Do not accidentally email the CV attachment to an untrusted address or put sensitive data into logs.

Dynamic page metadata, breadcrumbs and direct deep-link support, responsive layout, accessible form and properly governed closing deadline. Tests: valid active listing, unknown/closed listing, data persistence, rejected invalid files, email local delivery, authorization and input validation.

ACCEPTANCE: detail and application work from browser to DB to Mailpit; private documents stay private; no dead CTAs.

---

## PROMPT 18 — REPORT A PROBLEM / COMPLAINTS `/report-a-problem`

Implement the previously requested 'Report a Problem' feature for ALL public website visitors and, later, future signed-in users. The current phase covers anonymous/public visitors and optionally authenticated website editors only; it must not imply an existing student or staff portal. Ensure this is a real ticketing workflow rather than a decorative form. Categories: Website Bug, Admission Inquiry, Incorrect Website Information, Accessibility Issue, Website Media/Content, Other. Keep sensitive student/employee complaints routed to a restricted confidential process or safe contact instructions, NOT in publicly visible tickets.

Fields: category, short subject, detailed description, name (optional where appropriate), email/phone for response, optional screenshot with safe image-only upload, privacy acknowledgment. Enforce limits, file type/signature/size checks, sanitization, anti-spam and rate limiting. Generate unpredictable ticket reference, store status (`received`, `in_progress`, `awaiting_information`, `resolved`, `closed`) and create event history with timestamp (and editor attribution). Send locally testable acknowledgment and update notifications through SMTP. Provide secure ticket follow-up via signed emailed link/verified token instead of public enumerable ID. Feedback about resolution is optional and must be implemented if displayed.

In studio, authorized staff can assign/change ticket status, leave INTERNAL notes distinct from public replies, and log updates. All responses and state transitions must be auditable; don't expose other users' tickets, raw upload URLs or private notes. Use shared Alert/Toast/ErrorState components. Acceptance: create ticket; email captured in Mailpit; staff update ticket; user sees updated status via secure flow; authorization and failure-path tests pass.

---

---

## PROMPT 19 — FAQ PAGE `/faq`

Create an elegant public FAQ page in the same shared design system: introductory support text, categorized accessible accordion sections (Admissions, Academics/Programs, Scholarships, Campus Life, General Website Help), functional search, question deep-link anchors and relevant links to admissions/programs/contact. FAQs must come from approved CMS records. The current website's scholarship, facilities, affiliation and admissions claims must be verified; never publish unverified information or invented eligibility.

Use accessible button semantics, `aria-expanded` as appropriate, keyboard support, no-results and loading/error states, URL state/search where appropriate, useful mobile section spacing and readable typography. Add FAQ schema only when content is indexable/eligible, with no invented review ratings or claims of guaranteed rich-results presence. The page must still work with JS disabled for core visible content where feasible.

ACCEPTANCE: queries filter real approved FAQs, accordion works on keyboard, categories navigate, content reflects CMS edits, SEO and mobile tests pass.

---

## PROMPT 20 — PRIVACY POLICY PAGE `/privacy`

Build a polished, readable privacy policy page with a sticky-on-desktop optional table of contents, section anchor links, print-friendly typography, revision metadata controlled by editors and accessible small-screen layout. Draft a policy accurately describing this WEBSITE's actual forms: contact inquiries, admissions applications, career applications, support tickets, authentication for website editorial staff, site analytics (only if installed), SMTP notification services and uploads. Explicitly address guardian/minor information, PII purpose, access limits, reasonable security controls, retention and contact channels. Site analytics/cookies must not be asserted unless actually used.

Do not invent legal certifications, precise legal obligations, retention deadlines, processors, contact officers or automatic deletion rules. Create configurable placeholders in restricted CMS and mark the legal text 'requires institutional legal review' in documentation, rather than presenting generic AI-written legal terms as legally approved. Publish only college-approved policy before public launch; local preview may use clearly labeled draft. Handle consent notices and privacy links from all forms.

ACCEPTANCE: readable functional TOC, proper anchor/print style, complete mapping of implemented data collection, explicit college signoff blocker and no unsupported legal claims.

---

## PROMPT 21 — TERMS OF USE PAGE `/terms`

Build a complete Terms of Use page with professional institutional tone, coherent typography, accessible headings, table of contents, print style, contact reference and actual effective/revised date only when confirmed. Cover public website use, reasonable intellectual property/media ownership, user submission conduct, external-link disclaimers, content inaccuracies and intended use of application forms, without overstating college guarantees or legal authority. Do not copy/paste generic terms from the old site or fabricate legal rights, jurisdictions or institutional policies. Require legal/management approval before publishing as final.

Include proper canonical/noindex behavior for unapproved draft, breadcrumbs and footer navigation, consistent visual design and working heading anchors. Document how the page content is editable in website CMS and how archived revisions can be recovered. Test keyboard behavior, responsive layout and link correctness.

ACCEPTANCE: terms template fully implemented and style-consistent, link/anchor tests pass, legal approval requirement documented clearly.

---

## PROMPT 22 — WEBSITE-ONLY EDITORIAL CMS / CONTENT STUDIO `/studio`

Implement a professional restricted content studio needed to make the PUBLIC website independently maintainable. This is NOT the future college ERP portal. Editors should not see or control attendance, tuition fees, school accounts, academic results, teacher salaries or ERP users.

Roles: WebsiteAdmin and WebsiteEditor; optional content-specific permission for admissions/HR/complaints because those workflows contain PII. Authentication with hashed credentials or standards-compliant auth provider, secure HttpOnly cookies, session expiry, CSRF protection if applicable, login abuse protection, protected APIs and server authorization on EACH data access. Support bootstrap admin through a local environment-driven setup/CLI, not publicly available registration. Provide logout, password update or account management safely. Restrict private data downloads to authorized staff; never expose raw PII in public APIs.

CMS functional areas: dashboard of WEBSITE content (counts of drafts, published posts and unread inquiries); News editor (rich text sanitizer, media, preview, drafts, publish/schedule/unpublish); Program listings and details; Gallery albums and image metadata; faculty entries; public announcements; FAQs; vacancies and received applications; contact inquiries and support ticket statuses; admissions review/status updates; site settings (contact details, social links, SEO defaults). Provide confirmations before destructive/archive operations, autosave or honest save state, revision history or at least auditable changes, timestamps and user attribution, sensible validation, sorting, filters, pagination and real empty/loading/error states. No giant back office scope creep.

Provide a local seed script with **clearly labeled demo content** separate from approved live college content, and a documented content-approval workflow. Treat personally identifiable submissions as confidential and support cleanup/retention. Test unauthorized page/API access, role boundaries, CRUD, safe rich text rendering, editorial preview, publishing, uploads and cache invalidation. Studio must be `noindex`, excluded from public sitemap, and not linked in the public header. Do not include default credentials in repository.

ACCEPTANCE: an authorized content editor can create a draft article, review and publish it, and observe live public changes without code edits; an unauthenticated user cannot access editorial data or protected APIs; private inquiries remain private.

---

---

## PROMPT 23 — TECHNICAL SEO, CONTENT SEO, PERFORMANCE & ACCESSIBILITY PASS

Perform a site-wide professional SEO and quality implementation pass—not a generic checklist. Inspect ALL completed public URLs and repair weaknesses. Set canonical host after confirmation; configure Next.js Metadata API, unique descriptive titles/meta descriptions, reasonable Open Graph/Twitter cards (with real authorized images), correct favicon/app icons, `robots.ts`, XML sitemap including ONLY indexable published URLs, `lastmod` from real updates, semantic headings, page-specific breadcrumbs and appropriate structured data (CollegeOrUniversity/Organization, BreadcrumbList, Article/NewsArticle, Course, JobPosting as applicable). Do not add false star ratings, misleading schema or fake content to 'boost rankings'. Verify internal linking, search index controls for admissions tracking, website studio, form confirmation pages and unpublished content. Create an explicit historic URL redirect map from old `/index/...` paths to new paths; don't redirect all invalid pages to homepage. Prevent duplicate content between www/apex and trailing slash variants with configured canonical behavior.

Performance targets: Core Web Vitals LCP <= 2.5s, INP <= 200ms, CLS <= .1 at the 75th percentile when real field measurement is available. For lab audits use Lighthouse and document actual mobile and desktop scores, device and environment; aspirational 90+ performance/accessibility/best-practices/SEO where feasible but NEVER falsify reports. Use responsive sizes, `next/image`, correct image dimensions, font optimization, minimal client JS, streaming/suspense thoughtfully, caching and revalidation, compressed assets and loading state without layout shifts. Measure the cost of animations and third-party map/widgets.

Accessibility audit: axe + manual keyboard tests; meaningful focus order and indicators; WCAG 2.2 AA checks for landmarks, headings, forms, notifications, menu, dialog, lightbox, carousel (if any), error summaries, image alt, contrast, zoom and reduced motion. Run a crawler for broken internal links. Cross-browser check Chromium, Firefox and WebKit. Improve content readability and local search relevance naturally without keyword stuffing. Analytics only if configured with approved privacy/cookie behavior; do not claim active production Search Console unless credentials are supplied.

DELIVERABLES: `docs/SEO_AUDIT.md`, `docs/ACCESSIBILITY_REPORT.md`, `docs/PERFORMANCE_REPORT.md`, `docs/REDIRECTS.md`, implementation fixes and reproducible test commands. Each issue marked fixed, pending institution input, or known technical limitation. Acceptance: crawler has no unexpected broken pages, metadata correct, public sitemap clean, published-only indexation, tests/measurements documented.

---

---

## PROMPT 24 — TEST SUITE, API RESILIENCE, SECURITY REVIEW, CI/CD & LOCAL OPERATIONS

Treat this as a proper software product with repeatable evidence. Strengthen unit, integration and E2E tests for every page and critical workflow. Check in a `tests/` matrix that covers: Home links, mobile navigation, About factual rules, News search/filter/detail/publish, Gallery filtering/lightbox, Contact form send/persist/email, Programs details, Admissions complete flow + secure status tracking, Faculty public visibility, Careers uploads, Support ticket lifecycle, FAQ search, editorial permission boundaries, errors and 404. Test loading, empty, validation, rate-limited, unauthorized, DB unavailable, SMTP unavailable, file rejected and repeated submissions. Test that private applications cannot be accessed unauthenticated and that HTML injection is rendered safely. Add regression tests for any confirmed bugs.

Introduce reproducible scripts: `dev`, `build`, `start`, `lint`, `typecheck`, `format:check`, `test`, `test:integration`, `test:e2e`, `seed`, `db:check`, `healthcheck`, `audit:links` (adapt as real code requires). Include production-like local smoke testing using `next build` + `next start`, not only hot-reload mode. Test Mongo down/up reconnection behavior and Mailpit output. Configure environment validation and graceful failure; log with request IDs and redact personal information.

GitHub Actions CI on pull requests and main: pinned/secure workflow actions, `pnpm install --frozen-lockfile`, typecheck, lint, format, unit tests, integration tests using Mongo service/container, build, Playwright smoke tests (where runner is configured), dependency/security audit with appropriately triaged results, dependency caching, and test artifacts/screenshot reports when relevant. Fail workflow on genuine errors; never use blanket `continue-on-error`. Add branch protection recommendation and PR template. CD must remain DISABLED for production until server/domain/credentials explicitly provided; create a documented future staging/prod deploy workflow with secrets/env mapping and rollback strategy, no fake production deployment.

Create Docker Compose local services for app (optional), MongoDB and Mailpit; add Dockerfile multi-stage production build if justified, `.dockerignore`, `.gitignore`, sample env, healthchecks, persistent DB volume and backup/restore procedure. Avoid exposing MongoDB publicly. Document install steps on Windows (PowerShell), macOS and Linux, ports, startup, seeding, email inbox, local editor login initialization and troubleshooting. Add 404, global errors, empty API errors, toasts, dialogs, skeletons and generic outage behavior checks across the entire app.

Deliver `docs/TEST_REPORT.md`, `docs/SECURITY_CHECKLIST.md`, `.github/workflows/ci.yml`, deployment-readiness checklist, README and proof of actual executed checks. Explain any gaps honestly. Acceptance: fresh clone can be started locally from docs; CI file is valid and its steps run locally or in CI where possible; no user-facing dead paths; no test claims without output.

---

---

## PROMPT 25 — FINAL PRODUCT POLISH, CROSS-PAGE CONSISTENCY & RELEASE CANDIDATE

Perform a comprehensive site walkthrough as if reviewing a premium professional agency deliverable. Use ALL previous prompts and audit documents; preserve consistent visual language across Home, About, News, News Detail, Gallery, Contact, Academics, Program Detail, Admissions/Apply/Track, Faculty, Careers, Report a Problem, FAQ, Privacy, Terms, Studio and not-found/error/loading experiences. Check that no page feels like an unrelated template and all reusable components follow identical tokens. Fix typography, whitespace, section rhythm, mobile line lengths, image crops, icons, button heights, form labels, focus rings, hover behavior and footer consistency. Ensure motion is restrained and respects reduced-motion settings.

Run a complete matrix of desktop/tablet/mobile screenshots and E2E tests. Test every navbar/footer link, breadcrumb, CTA, filter, search, form, upload, lightbox, notification, action menu, login, CMS mutation, error recovery, 404, direct deep link, page refresh and browser back/forward. Ensure the external map, tel and mailto targets resolve sensibly. Confirm no legitimate users see sample data masquerading as actual news, faculty records or results. Flag every item requiring college authorization or missing asset: NEVER mark as complete without evidence.

Prepare release candidate package: architecture diagram, sitemap, implemented feature matrix with status (PASS/PENDING/BLOCKED), screenshots, test output, accessibility/performance findings, required college approvals, source/media rights register, seed/backup guide, GitHub Actions details and plain-English handover. Local staging is the deliverable; DO NOT deploy live or repoint DNS until separately approved. Never write '100% working' if tests or production integrations are incomplete.

At finish, report: exact pages/routes, working backend flows, MongoDB models, local commands, test pass/fail summary, unresolved issues, recommended next step and explicit reminder that ERP portal remains out of scope. Ask the owner to approve readiness before any production launch.

---

---

# ROUTES & EXECUTION ORDER

| Prompt | Scope                                                                 | Page/functional area  |
| ------ | --------------------------------------------------------------------- | --------------------- |
| 00     | GLOBAL PROJECT CHARTER AND NON-NEGOTIABLE RULES                       | Shared/infrastructure |
| 01     | LIVE WEBSITE RECONNAISSANCE, CONTENT & ASSET AUDIT                    | Shared/infrastructure |
| 02     | REPOSITORY, DEVELOPMENT ENVIRONMENT, DATA MODEL & BASE BACKEND        | Shared/infrastructure |
| 03     | GLOBAL DESIGN SYSTEM, SHELL, NAVIGATION & ALL SHARED STATES           | Shared/infrastructure |
| 04     | HOME PAGE                                                             | Shared/infrastructure |
| 05     | ABOUT US PAGE                                                         | /about                |
| 06     | NEWS & ANNOUNCEMENTS PAGE                                             | /news                 |
| 07     | INDIVIDUAL NEWS ARTICLE PAGE                                          | /news/[slug]          |
| 08     | GALLERY PAGE                                                          | /gallery              |
| 09     | CONTACT US PAGE                                                       | /contact              |
| 10     | ACADEMICS / PROGRAMS LIST PAGE                                        | /academics            |
| 11     | INDIVIDUAL PROGRAM PAGE                                               | /academics/[slug]     |
| 12     | ADMISSIONS OVERVIEW PAGE                                              | /admissions           |
| 13     | MULTI-STEP ADMISSION FORM                                             | /admissions/apply     |
| 14     | SECURE ADMISSION TRACKING                                             | /admissions/track     |
| 15     | FACULTY & LEADERSHIP PAGE                                             | /faculty              |
| 16     | CAREERS LISTING PAGE                                                  | /careers              |
| 17     | INDIVIDUAL VACANCY & APPLICATION                                      | /careers/[slug]       |
| 18     | REPORT A PROBLEM / COMPLAINTS                                         | /report-a-problem     |
| 19     | FAQ PAGE                                                              | /faq                  |
| 20     | PRIVACY POLICY PAGE                                                   | /privacy              |
| 21     | TERMS OF USE PAGE                                                     | /terms                |
| 22     | WEBSITE-ONLY EDITORIAL CMS / CONTENT STUDIO                           | /studio               |
| 23     | TECHNICAL SEO, CONTENT SEO, PERFORMANCE & ACCESSIBILITY PASS          | Shared/infrastructure |
| 24     | TEST SUITE, API RESILIENCE, SECURITY REVIEW, CI/CD & LOCAL OPERATIONS | Shared/infrastructure |
| 25     | FINAL PRODUCT POLISH, CROSS-PAGE CONSISTENCY & RELEASE CANDIDATE      | Shared/infrastructure |

# VERIFICATION MESSAGE TO SEND AFTER EVERY PROMPT

"Do not start the next prompt yet. Show exactly what you implemented, changed file paths, URL/routes I can visit locally, before/after screenshots where available, exact terminal commands and REAL outputs from lint/typecheck/test/build, MongoDB and Mailpit evidence where applicable, plus unresolved blockers. Mark each acceptance criterion PASS / FAIL / NEEDS CONTENT APPROVAL. Stop and await my approval."

# EXPECTED LOCAL COMMANDS (TO BE MADE REAL BY AGENT)

```bash
cp .env.example .env.local
pnpm install
docker compose up -d mongo mailpit
pnpm seed
pnpm dev
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
```

These commands are targets for the **new codebase**, not claims that a codebase has already been generated. The agent must keep script names and ports consistent in the README. For Windows provide equivalent PowerShell instructions. Local SMTP/Mailpit delivery is not production email delivery. No live deployment without approval.
