# THE SCOTT SCIENCE COLLEGE

# Editorial Studio Complete Usability Audit, Architecture Discovery & SaaS Redesign Specification

**Document Reference:** `docs/STUDIO_COMPLETE_AUDIT_AND_REDESIGN_DISCOVERY.md`  
**Date of Audit:** November 2026  
**Auditor Roles:** Senior SaaS Product Designer, Principal UX Researcher, Next.js Architect, Enterprise Admin Dashboard Specialist  
**Application Target:** The Scott Science College Website Editorial Studio (`/studio`)  
**Application Environment:** Local Next.js 16.4.3 App Router, React 19.3.0, TypeScript 6.0.3, MongoDB 9.11.2 (Port 27018), Node.js Runtime  
**Audit Status:** Complete Architectural & Usability Discovery (Investigation & Proposal Only — No Production Code Modified)

---

## 1. Executive Summary

### 1.1 Purpose and Context

The Scott Science College website features an institutional web presence paired with an internal content management workspace located at `/studio`. The public-facing website adheres to an academic design language: warm ivory (`#faf8f3`), deep navy headings (`#15364a`), restrained blue accents (`#176b9d`), serif typography (`Source Serif 4` / `Georgia`), and structured grid compositions.

However, the internal **Editorial Studio** currently presents significant usability friction for non-technical college staff. While the underlying backend architecture demonstrates rigor in security, cryptographic session tracking, and audit logging, the user interface exposes non-technical operators to implementation details, terminal-like form structures, and workflow traps.

### 1.2 High-Level Assessment: Current State vs. SaaS Vision

The existing Studio was engineered primarily as a series of verified administrative interfaces during early implementation prompts (specifically Prompts 21–22). It prioritizes defense-in-depth security, strict server-side schema adherence, and immutability over editorial ease-of-use.

| Dimension                    | Current Editorial Studio                                                                                                                | Target Modern SaaS Studio                                                                                                            |
| :--------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| **Information Architecture** | Flat, unsegmented horizontal top navigation that omits key desks (e.g., Announcements, Admissions, Privacy, Terms).                     | Collapsible vertical sidebar with hierarchical grouping (Content, Communications, Governance, Configuration).                        |
| **Data Discovery**           | Blank screens requiring users to click manual "Load" buttons; raw text lists without column headers, sorting, or multi-field filtering. | Modern interactive DataGrids with instant server search, status tabs (Drafts, In Review, Published, Archived), and sortable columns. |
| **Form Experience**          | Long monolithic vertical forms exposing raw regex patterns, datetime timezone offsets (`+05:00`), and pipe-delimited text (`\|`).       | Segmented tabbed or accordion forms with human-friendly date pickers, automated slug generation, and visual key-value builders.      |
| **Media Handling**           | Dropdown `<select>` menus displaying plain alt-text strings and raw 24-character hexadecimal MongoDB ObjectIds.                         | Visual Media Drawer with image thumbnails, dimension/credit previews, and status indicators.                                         |
| **Editorial Lifecycle**      | "Draft Trap": Editing a published document immediately revokes its public status, taking the live page down until re-approved.          | Dual-stage editing: Live published content remains active while working drafts undergo draft review and approval.                    |
| **Visual Styling**           | Public design tokens are explicitly disabled in Studio via `body:not(:has(.studio-workspace))` CSS isolation; fallback to bare forms.   | Unified, premium design system translating the college's navy/ivory brand into a high-density, accessible admin interface.           |

---

## 2. Existing Studio Architecture

### 2.1 Architecture Overview & Boundary Isolation

The Scott Science College platform maintains a strict boundary between two independent local systems:

1. **The Public Website & Editorial Studio (`apps/web`):** Runs on Next.js App Router (default port `3000`), MongoDB (`mongodb://127.0.0.1:27018/scott_local`), and handles public marketing, news, academic catalogues, admissions information, contact inquiries, support tickets, and career vacancies.
2. **The College Management ERP (`apps/erp`):** Completely independent, isolated application running on `127.0.0.2:3443` with its own isolated database (`27028`), TLS certificates, and distinct role models.

The Editorial Studio exists entirely within `apps/web` under the route group `src/app/(editor)/studio`. It does not import, share, or mutate ERP state.

```mermaid
graph TD
    Client["Browser / College Staff"] -->|HTTP /studio| Layout["(editor)/studio/layout.tsx"]
    Layout --> AuthCheck["Session Guard (currentEditor())"]
    AuthCheck -->|No Session| LoginView["studio/page.tsx (LoginForm)"]
    AuthCheck -->|Valid Session| Workspace["studio-workspace"]
    Workspace --> Nav["StudioNavigation (Horizontal Bar)"]
    Workspace --> Desks["Studio Desks (15 Modules)"]
    Desks --> API["/api/editor/* Route Handlers"]
    API --> Security["requireEditor() / requirePrivateAccess()"]
    Security --> AuditLog["EditorialAudit / PrivateAccessAudit"]
    API --> DB[("MongoDB (Port 27018)")]
    DB --> Models["Mongoose Models (allModels)"]
    Models --> MediaDisk[("Local Media Mount: .local/media")]
```

### 2.2 Application Runtime & Next.js App Router Structure

The application uses Next.js 16.4.3 App Router with standalone output bundling.

- **Route Group:** `apps/web/src/app/(editor)/` isolates editorial pages from the marketing site header and footer.
- **Root Studio Layout:** `apps/web/src/app/(editor)/studio/layout.tsx` wraps all authenticated pages in:
  - `studio-workspace` container.
  - `StudioNavigation` (top horizontal navigation bar).
  - `ConfirmationProvider` (native modal dialog provider for dirty-form checking).
  - `EditorChanges` (client-side in-memory dirty tracking listening to `scott:editor-saved` and `beforeunload`).
- **Dynamic Policy:** All studio routes enforce `export const dynamic = 'force-dynamic'` and `robots: { index: false, follow: false }`.

### 2.3 Authentication & Session Lifecycle

- **Entry Point:** POST `/api/auth/login` and POST `/api/auth/logout`.
- **Session Tokens:** 96-character random hexadecimal tokens hashed with SHA-256 (`digest(token)`).
- **Session Model:** `EditorialSession` in MongoDB stores `tokenHash`, `userId`, `credentialVersion`, and `expiresAt` (8-hour TTL).
- **Cookie Security:** Cookie name `scott_editor`, `HttpOnly`, `SameSite=Strict`, `Path=/`, and `Secure` in production.
- **Credential Versioning:** When an editor changes their password at `/studio/account`, `EditorialUser.credentialVersion` increments atomically. All existing sessions immediately become invalid because `session.credentialVersion !== user.credentialVersion`.
- **Account Provisioning:** No self-registration. Accounts are provisioned via the command-line script:
  `pnpm editor:create` (`apps/web/scripts/create-editor.ts`).

### 2.4 Authorization Model & Capability Matrix

The system uses a two-tier core role system with three granular confidential capability flags:

| Role / Capability                                  | Source Definition                        | Permitted Studio Actions                                                                                                                                                                  |
| :------------------------------------------------- | :--------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **WebsiteEditor**                                  | `role: 'Editor' \| 'WebsiteEditor'`      | Create drafts, edit unapproved drafts, submit content for review (`send-review`). Cannot publish or approve public content.                                                               |
| **WebsiteAdmin**                                   | `role: 'Admin' \| 'WebsiteAdmin'`        | All editor permissions + verify facts, approve and publish content, schedule publications, archive records, view system activity audits (`/studio/activity`), and create news categories. |
| **Inquiry Access** (`inquiryAccess: true`)         | Granular boolean flag on `EditorialUser` | Access `/studio/inquiries`, view visitor contact inquiries, view inquirer PII, and add internal review notes.                                                                             |
| **Recruitment Access** (`recruitmentAccess: true`) | Granular boolean flag on `EditorialUser` | Access `/studio/recruitment`, view candidate applications, and download private CV resumes (`/api/editor/recruitment/resume`).                                                            |
| **Support Access** (`supportAccess: true`)         | Granular boolean flag on `EditorialUser` | Access `/studio/support`, view problem reports/tickets, download error screenshots, assign tickets, and post internal/public responses.                                                   |

### 2.5 Storage & Media Pipeline Architecture

- **Media Files Location:** Physical media files are stored outside `public/` in `.local/media/` (or configured `MEDIA_ROOT`).
- **Public Serving Gate:** Media is served exclusively through `/api/media/[id]` and `/api/media/[id]/optimized`.
- **Integrity Gates:** Every media request executes strict validation:
  1. `AssetRecord` exists with `rightsStatus === 'approved'`.
  2. `approvedBy` is a valid `EditorialUser` ObjectId.
  3. `consentApproved === true` if `consentRequired === true`.
  4. Real-path check prevents directory traversal out of `MEDIA_ROOT`.
  5. SHA-256 hash matches the exact bytes on disk.
  6. Magic-number inspection validates binary headers (`PNG`, `JPEG`, `WEBP`, `AVIF`, `MP4`, `WEBM`).
- **Upload Status:** Browser file uploads are **intentionally disabled** via `apps/web/src/lib/media/index.ts` (`rejectUpload()` throws 415 `UNSUPPORTED_UPLOAD`). Assets must be pre-provisioned on disk and registered in `AssetRecord`.

### 2.6 Public Website Integration & Publishing Gates

Content rendered on the public website must pass the strict database query filter defined in `apps/web/src/repositories/editorial.ts`:

```typescript
export const publicFilter = {
  state: 'published',
  needsVerification: false,
  developmentOnly: false,
  approvedAt: { $type: 'date' },
  approvedBy: { $type: 'objectId' },
} as const;
```

If an item has `developmentOnly: true`, or `needsVerification: true`, or lacks an administrator's `approvedBy` signature, it will never appear on the public website.

### 2.7 Source Files Reference Map

- **Layout & Navigation:**
  - `apps/web/src/app/(editor)/studio/layout.tsx`
  - `apps/web/src/components/layout/studio-navigation.tsx`
  - `apps/web/src/components/layout/editor-changes.tsx`
- **Dashboard & Home:**
  - `apps/web/src/app/(editor)/studio/page.tsx`
  - `apps/web/src/services/studio-dashboard.ts`
  - `apps/web/src/components/sections/studio-tools.tsx`
- **Core Desks:**
  - `apps/web/src/components/sections/news-editor.tsx`
  - `apps/web/src/components/sections/program-editor.tsx`
  - `apps/web/src/components/sections/gallery-editor.tsx`
  - `apps/web/src/components/sections/directory-editor.tsx`
  - `apps/web/src/components/sections/website-desk.tsx` (Notices & FAQs)
  - `apps/web/src/components/sections/legal-desk.tsx` (Privacy & Terms)
  - `apps/web/src/components/sections/settings-desk.tsx`
  - `apps/web/src/components/sections/admissions-editor.tsx`
  - `apps/web/src/components/sections/inquiry-desk.tsx`
  - `apps/web/src/components/sections/recruitment-desk.tsx`
  - `apps/web/src/components/sections/support-desk.tsx`
  - `apps/web/src/components/sections/activity-desk.tsx`
  - `apps/web/src/components/sections/account-password.tsx`
- **Authentication & Security:**
  - `apps/web/src/lib/auth/session.ts`
  - `apps/web/src/lib/auth/crypto.ts`
  - `apps/web/src/lib/auth/roles.ts`
- **Database & Services:**
  - `apps/web/src/models/index.ts`
  - `apps/web/src/models/website-record.ts`
  - `apps/web/src/models/editorial-audit.ts`
  - `apps/web/src/models/private-submissions.ts`

---

## 3. Complete Route and Page Inventory

The existing Studio contains **27 distinct routes** across desks, dynamic detail editors, previews, and APIs.

| Route Path                               | Associated Page Component         | Primary Desk Component                      | Authorization Level                 | Primary Purpose                                                                 |
| :--------------------------------------- | :-------------------------------- | :------------------------------------------ | :---------------------------------- | :------------------------------------------------------------------------------ |
| `/studio`                                | `studio/page.tsx`                 | `LoginForm` or `StudioTools`                | Public / Any Editor                 | Studio root: Sign-in view for guests; metric overview & desk links for editors. |
| `/studio/news`                           | `studio/news/page.tsx`            | `NewsDesk`                                  | WebsiteEditor                       | Paginated listing of college news articles; category creation for Admin.        |
| `/studio/news/new`                       | `studio/news/new/page.tsx`        | `NewsEditor`                                | WebsiteEditor                       | Form to create a new draft news story.                                          |
| `/studio/news/[id]`                      | `studio/news/[id]/page.tsx`       | `NewsEditor`                                | WebsiteEditor                       | Edit, review, publish, schedule, or archive an existing news story.             |
| `/studio/news/[id]/preview`              | `.../preview/page.tsx`            | `NewsStory`                                 | WebsiteEditor                       | Full-width private preview of article formatting and rich blocks.               |
| `/studio/programs`                       | `studio/programs/page.tsx`        | `ProgramDesk`                               | WebsiteEditor                       | Paginated catalogue of academic programmes.                                     |
| `/studio/programs/new`                   | `studio/programs/new/page.tsx`    | `ProgramEditor`                             | WebsiteEditor                       | Create a new academic programme draft.                                          |
| `/studio/programs/[id]`                  | `studio/programs/[id]/page.tsx`   | `ProgramEditor`                             | WebsiteEditor                       | Edit academic curriculum, admission criteria, FAQs, and status.                 |
| `/studio/gallery`                        | `studio/gallery/page.tsx`         | `GalleryDesk`                               | WebsiteEditor                       | Paginated list of photo albums.                                                 |
| `/studio/gallery/new`                    | `studio/gallery/new/page.tsx`     | `GalleryAlbumEditor`                        | WebsiteEditor                       | Create a new photo album draft.                                                 |
| `/studio/gallery/[id]`                   | `studio/gallery/[id]/page.tsx`    | `GalleryAlbumEditor` + `GalleryPhotoEditor` | WebsiteEditor                       | Edit album metadata and manage stacked photo forms.                             |
| `/studio/directory/faculty`              | `directory/[kind]/page.tsx`       | `Desk` (Faculty)                            | WebsiteEditor                       | Paginated list of faculty profiles.                                             |
| `/studio/directory/faculty/new`          | `directory/[kind]/new/...`        | `DirectoryEditor`                           | WebsiteEditor                       | Create a new faculty member profile.                                            |
| `/studio/directory/faculty/[recordId]`   | `directory/[kind]/[recordId]/...` | `DirectoryEditor`                           | WebsiteEditor                       | Edit biography, qualifications, appointment status, and portraits.              |
| `/studio/directory/vacancies`            | `directory/[kind]/page.tsx`       | `Desk` (Vacancies)                          | WebsiteEditor                       | Paginated list of job openings.                                                 |
| `/studio/directory/vacancies/new`        | `directory/[kind]/new/...`        | `DirectoryEditor`                           | WebsiteEditor                       | Create a new career vacancy draft.                                              |
| `/studio/directory/vacancies/[recordId]` | `directory/[kind]/[recordId]/...` | `DirectoryEditor`                           | WebsiteEditor                       | Edit job requirements, responsibilities, deadlines, and status.                 |
| `/studio/notices`                        | `studio/notices/page.tsx`         | `WebsiteDesk` (kind='notices')              | WebsiteEditor                       | Manage urgent homepage announcements and public banners.                        |
| `/studio/faqs`                           | `studio/faqs/page.tsx`            | `WebsiteDesk` (kind='faqs')                 | WebsiteEditor                       | Manage searchable FAQ questions, answers, and helpful links.                    |
| `/studio/settings`                       | `studio/settings/page.tsx`        | `SettingsDesk`                              | WebsiteEditor                       | Manage contact details, home intro, features, canonical URL, and SEO.           |
| `/studio/legal/privacy`                  | `legal/privacy/page.tsx`          | `LegalDesk` (kind='privacy')                | WebsiteEditor                       | Manage institutional privacy policy text, sections, and 9 signoffs.             |
| `/studio/legal/terms`                    | `legal/terms/page.tsx`            | `LegalDesk` (kind='terms')                  | WebsiteEditor                       | Manage website terms of service text, sections, and signoffs.                   |
| `/studio/admissions`                     | `studio/admissions/page.tsx`      | `AdmissionsEditor` + `AdmissionReview`      | WebsiteEditor (Admin for review)    | Manage admissions guide, online intake policy toggle, and application statuses. |
| `/studio/inquiries`                      | `studio/inquiries/page.tsx`       | `InquiryDesk`                               | WebsiteEditor + `inquiryAccess`     | View confidential visitor contact inquiries and record review notes.            |
| `/studio/recruitment`                    | `studio/recruitment/page.tsx`     | `RecruitmentDesk`                           | WebsiteEditor + `recruitmentAccess` | Review job applications and download private candidate CVs.                     |
| `/studio/support`                        | `studio/support/page.tsx`         | `SupportDesk`                               | WebsiteEditor + `supportAccess`     | Manage visitor support tickets, error screenshots, and replies.                 |
| `/studio/activity`                       | `studio/activity/page.tsx`        | `ActivityDesk`                              | WebsiteAdmin                        | Paginated system-wide metadata audit log of all editor mutations.               |
| `/studio/account`                        | `studio/account/page.tsx`         | `AccountPassword`                           | Authenticated Staff                 | Self-service password updates with global session invalidation.                 |

---

## 4. Complete Feature and Module Inventory

### 4.1 Master Feature Matrix

| Module          | Core Functionality                  | Target Roles   | Create | Update | Archive | Public Impact                          | Primary Dependencies            | Status            |
| :-------------- | :---------------------------------- | :------------- | :----- | :----- | :------ | :------------------------------------- | :------------------------------ | :---------------- |
| **News**        | College updates & articles          | Editor / Admin | Yes    | Yes    | Yes     | Modifies `/news` and `/news/[slug]`    | `NewsArticle`, `AssetRecord`    | Fully Implemented |
| **Programs**    | Academic curricula & degrees        | Editor / Admin | Yes    | Yes    | Yes     | Modifies `/academics` & details        | `Program`, `AssetRecord`        | Fully Implemented |
| **Gallery**     | Campus photo albums & captions      | Editor / Admin | Yes    | Yes    | Yes     | Modifies `/gallery` & album views      | `GalleryAlbum`, `GalleryItem`   | Fully Implemented |
| **Faculty**     | Staff profiles & qualifications     | Editor / Admin | Yes    | Yes    | Yes     | Modifies `/faculty` & About page       | `FacultyProfile`, `AssetRecord` | Fully Implemented |
| **Vacancies**   | Job openings & deadlines            | Editor / Admin | Yes    | Yes    | Yes     | Modifies `/careers` & detail views     | `Vacancy`                       | Fully Implemented |
| **Notices**     | Emergency banners & announcements   | Editor / Admin | Yes    | Yes    | Yes     | Modifies Home announcement bar         | `WebsiteRecord` (kind=notices)  | Fully Implemented |
| **FAQs**        | Categorized questions & answers     | Editor / Admin | Yes    | Yes    | Yes     | Modifies `/faq` and Home FAQ           | `WebsiteRecord` (kind=faqs)     | Fully Implemented |
| **Settings**    | Contact, hours, socials, home intro | Editor / Admin | No     | Yes    | Yes     | Modifies `/contact`, footer, Home      | `SiteSetting`                   | Fully Implemented |
| **Admissions**  | Admissions guidance & intake policy | Editor / Admin | No     | Yes    | No      | Modifies `/admissions`, activates form | `SiteSetting` (key=admissions)  | Fully Implemented |
| **App Review**  | Application status management       | WebsiteAdmin   | No     | Yes    | No      | Modifies `/admissions/track` view      | `AdmissionApplication`          | Fully Implemented |
| **Legal**       | Privacy policy & Terms of use       | Editor / Admin | Yes    | Yes    | Yes     | Modifies `/privacy` and `/terms`       | `WebsiteRecord` (privacy/terms) | Fully Implemented |
| **Inquiries**   | Contact form submissions            | Inquiry Role   | No     | Status | No      | None (Private Internal)                | `ContactInquiry`, `Audit`       | Fully Implemented |
| **Recruitment** | CVs & candidate applications        | Recruitment    | No     | Status | No      | None (Private Internal)                | `JobApplication`, `Audit`       | Fully Implemented |
| **Support**     | Bug reports & visitor tickets       | Support Role   | No     | Status | No      | Inquirer tracking view                 | `SupportTicket`, `Audit`        | Fully Implemented |
| **Activity**    | Mutation audit log                  | WebsiteAdmin   | No     | No     | No      | None (Private Internal)                | `EditorialAudit`                | Fully Implemented |
| **Account**     | Password self-service               | All Users      | No     | Yes    | No      | None (Private Internal)                | `EditorialUser`, `Session`      | Fully Implemented |

---

### 4.2 Deep-Dive Module Breakdown (12-Point Analysis)

#### 1. News Desk (`/studio/news`)

1. **What it does:** Allows staff to author, format, review, schedule, and publish college news articles, press releases, and announcements.
2. **Why college needs it:** Essential for communicating campus events, academic milestones, student achievements, and official notices to students, parents, and the public.
3. **Roles permitted:** `WebsiteEditor` can create and edit drafts; `WebsiteAdmin` can approve, publish, and schedule.
4. **Information viewed:** Article title, URL slug, publication status badge, development-only indicator, and scheduled release date.
5. **Information created:** New article drafts with title, slug, excerpt, body, rich content blocks, author credit, news type, cover image, and scheduling timestamps.
6. **Information updated:** Any draft or published article field; changing content revokes approval.
7. **Deletion / Archiving:** Archived via `DELETE /api/editor/news/[id]`; record remains in database with `state: 'archived'` and is removed from the public site.
8. **Public impact:** Published articles appear on `/news`, `/news/[slug]`, and the homepage news grid.
9. **Drafts / Previews:** Dedicated preview route at `/studio/news/[id]/preview` renders the full article with styling before publishing.
10. **Validations & restrictions:** Strict slug regex (`[a-z0-9]+(-[a-z0-9]+)*`), title maximum 160 characters, excerpt maximum 500 characters, body text maximum 10,000 characters. Publishing requires non-empty source reference and administrator confirmation.
11. **Dependencies:** `NewsArticle` model, `NewsCategory` model, `AssetRecord` for cover images.
12. **Current problems & limitations:** No search or filtering on the main list; rich block builder is clunky and requires manual field creation; no auto-slug generation from title; saving an edit immediately unpublishes the live article.

#### 2. Academic Programs Desk (`/studio/programs`)

1. **What it does:** Manages public degree programmes, intermediate tracks (FSc Pre-Medical, Pre-Engineering, ICS), eligibility rules, and curricula.
2. **Why college needs it:** Prospective students and parents evaluate the college based on available academic offerings and affiliation details.
3. **Roles permitted:** `WebsiteEditor` (drafts), `WebsiteAdmin` (publishing).
4. **Information viewed:** Program title, slug, editorial state, and development flag.
5. **Information created:** Comprehensive degree entries with duration, accreditation, affiliations, eligibility criteria, study goals, career pathways, campus facilities, and subject combinations.
6. **Information updated:** Program structure, descriptions, intake status (`open`, `closed`, `upcoming`), and embedded FAQs.
7. **Deletion / Archiving:** Archiving removes the program from public listings; retained in database.
8. **Public impact:** Direct impact on `/academics`, `/academics/[slug]`, and the homepage program explorer.
9. **Drafts / Previews:** Supported via draft states, but lacks an isolated public preview route like News.
10. **Validations & restrictions:** Valid category (`intermediate`, `associate`, `undergraduate`), deduplication key, required source reference.
11. **Dependencies:** `Program` model, `AssetRecord` for programme illustrations.
12. **Current problems & limitations:** Users must enter multiple structured lists (`studyGoals`, `pathways`, `facilities`, `subjects`) as raw text separated by newlines in plain textareas.

#### 3. Gallery Desk (`/studio/gallery`)

1. **What it does:** Organizes campus photography into categorized albums with individual photo captions and alt tags.
2. **Why college needs it:** Showcases campus life, science laboratories, sports tournaments, and annual ceremonies to build institutional prestige.
3. **Roles permitted:** `WebsiteEditor` (drafts), `WebsiteAdmin` (publishing).
4. **Information viewed:** Album title, slug, status, and associated photos.
5. **Information created:** Albums with event dates and categories (`campus`, `academics`, `events`, `sports`); photos attached to albums.
6. **Information updated:** Album metadata, photo captions, sort order numbers, and alt text.
7. **Deletion / Archiving:** Albums and individual photos can be archived independently.
8. **Public impact:** Modifies `/gallery` and `/gallery/[slug]` lightbox galleries.
9. **Drafts / Previews:** Album state governs whether it is public.
10. **Validations & restrictions:** Photos require approved `AssetRecord` IDs, verified consent flags, and mandatory alt text.
11. **Dependencies:** `GalleryAlbum` and `GalleryItem` models, `.local/media` storage.
12. **Current problems & limitations:** Critical usability blocker: The album edit page stacks an individual full-form editor for _every single photo_ on a single scrolling page. Image selection uses a blind dropdown of text strings.

#### 4. Faculty Directory Desk (`/studio/directory/faculty`)

1. **What it does:** Maintains public faculty profiles, academic appointments, designations, departments, and research biographies.
2. **Why college needs it:** Highlights teacher qualifications, faculty experience, and departmental leadership to establish academic credibility.
3. **Roles permitted:** `WebsiteEditor` (drafts), `WebsiteAdmin` (publishing).
4. **Information viewed:** Faculty name, designation, department, and state badge.
5. **Information created:** Profile with name, slug, department, leadership group (`board`, `administration`, `coordination`), biography, and qualifications.
6. **Information updated:** Designation, portrait asset, appointment verification, and verified-until date.
7. **Deletion / Archiving:** Profiles can be archived to hide former staff without deleting historical records.
8. **Public impact:** Renders on `/faculty` and the leadership showcase on `/about`.
9. **Drafts / Previews:** Draft profiles remain hidden from public view.
10. **Validations & restrictions:** Strict consent requirement (`consentApproved: true`), appointment verification flag, private contact fields stripped from public views.
11. **Dependencies:** `FacultyProfile` model, `AssetRecord` for portrait images.
12. **Current problems & limitations:** Qualifications must be typed as newline-separated strings; portrait selection is a dropdown of image IDs; no search bar to find a specific professor.

#### 5. Career Vacancies Desk (`/studio/directory/vacancies`)

1. **What it does:** Posts official employment openings for teaching faculty, laboratory technicians, and administrative staff.
2. **Why college needs it:** Attracts qualified instructors and staff while preventing unauthorized recruitment scams.
3. **Roles permitted:** `WebsiteEditor` (drafts), `WebsiteAdmin` (publishing).
4. **Information viewed:** Job title, category (`academic`, `administration`, `campus-support`), employment type (`full-time`, `part-time`, `contract`), and status (`open`, `closed`).
5. **Information created:** Vacancies with location, summary, requirements, responsibilities, application instructions, and closing deadlines.
6. **Information updated:** Extension of application deadlines, closing filled positions, updating job descriptions.
7. **Deletion / Archiving:** Archiving hides the vacancy and closes recruitment.
8. **Public impact:** Updates `/careers` and individual vacancy pages `/careers/[slug]`.
9. **Drafts / Previews:** Drafts remain private.
10. **Validations & restrictions:** Must provide genuine application deadline, Pakistan timezone, and source reference.
11. **Dependencies:** `Vacancy` model.
12. **Current problems & limitations:** Requirements and responsibilities are entered in unformatted textareas; no integration with the applicant tracking view on the same page.

#### 6. Announcements & Notices Desk (`/studio/notices`)

1. **What it does:** Manages urgent college banners, holiday notices, examination schedule alerts, and weather closures.
2. **Why college needs it:** Critical for rapid broadcast of time-sensitive operational updates to students and staff.
3. **Roles permitted:** `WebsiteEditor` (drafts), `WebsiteAdmin` (publishing).
4. **Information viewed:** Notice title, announcement key, status, and expiry timestamp.
5. **Information created:** Public announcement with title, slug, body text, publication time, and expiry date.
6. **Information updated:** Updating announcement text, extending expiry, or manually archiving.
7. **Deletion / Archiving:** Archiving immediately pulls the banner from the public homepage.
8. **Public impact:** Renders in the homepage announcement bar and pinned notices section.
9. **Drafts / Previews:** Revisions are tracked; previous snapshots can be restored.
10. **Validations & restrictions:** Key must match slug format, body minimum 10 characters, maximum 2,000 characters.
11. **Dependencies:** `WebsiteRecord` model (stored under `kind: 'notices'`).
12. **Current problems & limitations:** Not listed in the top navigation bar! Operators must find it via the dashboard grid. The page starts completely blank until the user clicks "Find records".

#### 7. FAQs Desk (`/studio/faqs`)

1. **What it does:** Curates frequently asked questions across admissions, fees, campus facilities, and academic rules.
2. **Why college needs it:** Reduces routine front-desk telephone inquiries and empowers prospective students to self-serve information.
3. **Roles permitted:** `WebsiteEditor` (drafts), `WebsiteAdmin` (publishing).
4. **Information viewed:** Question title, category, anchor key, and answer.
5. **Information created:** Question, anchor key (slug), category (`admissions`, `academics`, `campus`, `general`), answer text, and internal links.
6. **Information updated:** Refining answers, re-ordering items, updating related links.
7. **Deletion / Archiving:** Archiving removes the FAQ from the public site.
8. **Public impact:** Modifies `/faq` and the homepage FAQ accordion preview.
9. **Drafts / Previews:** Stored as `WebsiteRecord` with full revision snapshots.
10. **Validations & restrictions:** Answer minimum 10 characters, maximum 3,000 characters; link targets restricted to an approved allowlist.
11. **Dependencies:** `WebsiteRecord` model (stored under `kind: 'faqs'`).
12. **Current problems & limitations:** Shared component with Notices (`WebsiteDesk`); lists items as plain text buttons; requires clicking "Find records" to see existing items.

#### 8. Website Settings Desk (`/studio/settings`)

1. **What it does:** Manages global site configuration: official contact numbers, email, campus physical address, office hours, social media links, homepage introduction text, and SEO defaults.
2. **Why college needs it:** Keeps official contact channels and campus operating hours accurate across the entire website footer, header, and contact pages.
3. **Roles permitted:** `WebsiteEditor` (drafts), `WebsiteAdmin` (publishing).
4. **Information viewed:** Public contact details, office hours, socials, home introduction, and feature cards.
5. **Information created:** Setting records for `publicContact`, `homeContent`, `organization`, and `seoDefaults`.
6. **Information updated:** Address, phone, hours, social links, hero caption, and introductory paragraphs.
7. **Deletion / Archiving:** Archiving revokes approved settings, causing the public site to fall back to safe minimal defaults.
8. **Public impact:** Directly affects `/contact`, global footer, homepage hero, and search engine meta tags.
9. **Drafts / Previews:** Versioned with rollback capability.
10. **Validations & restrictions:** Strict URL validation for socials; phone format checks; requires institutional accuracy confirmation.
11. **Dependencies:** `SiteSetting` model.
12. **Current problems & limitations:** High user friction: requires formatting office hours, social links, and home features with pipe characters (`|`). Home logo and hero image require typing raw 24-character hexadecimal MongoDB ObjectIds. Saving a draft unpublishes live contact details.

#### 9. Admissions Content & Policy Desk (`/studio/admissions`)

1. **What it does:** Controls public admissions requirements, eligibility criteria, step-by-step guidance, and houses the master toggle for the online application intake form.
2. **Why college needs it:** Enforces strict institutional control over admissions cycles, ensuring online applications only accept submissions when authorized by the principal/board.
3. **Roles permitted:** `WebsiteEditor` (content editing), `WebsiteAdmin` (approval & policy toggle).
4. **Information viewed:** Admissions status (`open`, `closed`, `upcoming`), opening/closing dates, application policy state, and required documents.
5. **Information created:** Admissions cycle guidance, step descriptions, and retention policies.
6. **Information updated:** Updating application dates, adding required documents, toggling online form availability.
7. **Deletion / Archiving:** Cannot delete; can be set to unapproved/private.
8. **Public impact:** Modifies `/admissions`; toggling `applicationPolicy.enabled` directly opens or disables the public form at `/admissions/apply`.
9. **Drafts / Previews:** Re-verification automatically expires after `verifiedUntil` timestamp.
10. **Validations & restrictions:** Activating intake requires explicit policy revision text, guardian consent notice, and privacy notice.
11. **Dependencies:** `SiteSetting` (`key: 'admissions'`), `Program` models.
12. **Current problems & limitations:** Not in the top navigation bar. Extremely dense screen combining marketing copy with legal compliance and intake controls.

#### 10. Admissions Application Review Desk (`/studio/admissions#review`)

1. **What it does:** Allows authorized admissions officers to look up an applicant by reference number and update their status (`received`, `under-review`, `additional-information`, `approved`, `declined`).
2. **Why college needs it:** Coordinates the evaluation of submitted student applications and provides secure, verified tracking updates to applicants.
3. **Roles permitted:** Restricted to `WebsiteAdmin` only.
4. **Information viewed:** Application reference, program applied for, submission date, current status, and retention review deadline. (Personal academic transcripts and identity documents are deliberately hidden in this desk for privacy).
5. **Information created:** Status update transitions and private internal review notes.
6. **Information updated:** Changes applicant-visible status.
7. **Deletion / Archiving:** No deletion; retention review dates govern data lifecycle.
8. **Public impact:** Updates what the student sees when checking `/admissions/track` with their reference code.
9. **Drafts / Previews:** None; updates take effect immediately upon save.
10. **Validations & restrictions:** Valid 39-character application reference required to load a record.
11. **Dependencies:** `AdmissionApplication` model.
12. **Current problems & limitations:** Tucked at the very bottom of the admissions content page; requires typing the exact reference code with no list or search capability.

#### 11. Legal Desks: Privacy Policy & Terms of Use (`/studio/legal/privacy`, `/studio/legal/terms`)

1. **What it does:** Manages the legal wording, privacy disclosures, data retention rules, and terms of use for the college website.
2. **Why college needs it:** Ensures regulatory compliance with data protection standards, minor protection, and institutional disclaimers.
3. **Roles permitted:** `WebsiteEditor` (drafts), `WebsiteAdmin` (approval).
4. **Information viewed:** Legal document sections, introduction, contact channel, and signoff status.
5. **Information created:** Policy drafts divided into titled sections.
6. **Information updated:** Refining clauses, updating contact details, re-certifying institutional review.
7. **Deletion / Archiving:** Archiving withdraws the policy, displaying a "Pending Institutional Review" banner on the public site.
8. **Public impact:** Modifies `/privacy` and `/terms`.
9. **Drafts / Previews:** Full version history with point-in-time recovery.
10. **Validations & restrictions:** Publishing is completely blocked unless the administrator checks all 9 institutional review flags.
11. **Dependencies:** `WebsiteRecord` model (stored under `kind: 'privacy'` and `kind: 'terms'`).
12. **Current problems & limitations:** Not in top navigation; requires manual "Load document" click; 9 mandatory checkboxes overwhelm users even for trivial typographical corrections.

#### 12. Confidential Inquiries Desk (`/studio/inquiries`)

1. **What it does:** Secure inbox for contact form submissions received from `/contact`.
2. **Why college needs it:** Allows administrative staff to respond to public inquiries, campus visit requests, and general questions.
3. **Roles permitted:** Requires explicit `inquiryAccess: true` capability flag.
4. **Information viewed:** Inquirer name, email, phone number, subject, message, submission date, and audit trail.
5. **Information created:** Internal staff review notes (which are never emailed to the visitor).
6. **Information updated:** Status transitions (`received`, `in-review`, `closed`).
7. **Deletion / Archiving:** No direct deletion; audited retention lifecycle.
8. **Public impact:** None; purely internal back-office operation.
9. **Drafts / Previews:** N/A.
10. **Validations & restrictions:** Every detail read operation is permanently recorded in `PrivateAccessAudit`.
11. **Dependencies:** `ContactInquiry`, `PrivateAccessAudit`.
12. **Current problems & limitations:** Loads empty; user must click "Load inquiries"; displays results as a raw vertical list of text buttons without a structured table layout.

#### 13. Confidential Recruitment Desk (`/studio/recruitment`)

1. **What it does:** Review portal for employment applications and resumes submitted through `/careers/[slug]`.
2. **Why college needs it:** Enables the HR committee and department chairs to review applicants for open faculty and staff positions.
3. **Roles permitted:** Requires explicit `recruitmentAccess: true` capability flag.
4. **Information viewed:** Candidate name, contact details, qualifications summary, cover letter, and vacancy title.
5. **Information created:** Candidate evaluation notes.
6. **Information updated:** Application review state.
7. **Deletion / Archiving:** No deletion; retention review rules apply.
8. **Public impact:** None (internal only).
9. **Drafts / Previews:** Direct download link for candidate resume files (`/api/editor/recruitment/resume`).
10. **Validations & restrictions:** Every resume download is audited with editor ID, candidate reference, and timestamp.
11. **Dependencies:** `JobApplication`, `PrivateAccessAudit`.
12. **Current problems & limitations:** Only shows latest 50 applications without search or filtering; displays as an unstyled list; no status filtering.

#### 14. Website Support Desk (`/studio/support`)

1. **What it does:** Manages bug reports, broken link notifications, and accessibility feedback submitted via `/report-a-problem`.
2. **Why college needs it:** Allows webmasters and IT staff to triage technical issues and coordinate fixes.
3. **Roles permitted:** Requires explicit `supportAccess: true` capability flag.
4. **Information viewed:** Ticket reference, category, URL where error occurred, visitor description, and error screenshot.
5. **Information created:** Internal notes, public follow-up responses (viewable by the reporter), and staff assignment.
6. **Information updated:** Status workflow (`received` -> `in-progress` -> `resolved` -> `closed`).
7. **Deletion / Archiving:** Closed tickets remain retained for technical audit.
8. **Public impact:** Public replies are displayed to visitors on `/support/status`.
9. **Drafts / Previews:** N/A.
10. **Validations & restrictions:** State transitions enforce valid progression; screenshot downloads are audited.
11. **Dependencies:** `SupportTicket`, `SupportSession`, `PrivateAccessAudit`.
12. **Current problems & limitations:** Clunky interface; assignee dropdown displays raw ObjectIds if usernames are unpopulated; no batch assignment.

#### 15. System Activity Audit Desk (`/studio/activity`)

1. **What it does:** Immutable audit log tracking every mutation (POST, PATCH, DELETE) made across the Studio.
2. **Why college needs it:** Crucial for accountability, security audits, forensic investigation of unintended deletions, and regulatory compliance.
3. **Roles permitted:** Restricted to `WebsiteAdmin` only.
4. **Information viewed:** Timestamp (Pakistan time), HTTP method, endpoint path, editor actor ID, outcome (`attempted`, `completed`, `failed`), and affected resource ID.
5. **Information created:** Generated automatically by the `endpoint()` wrapper on mutations; cannot be manually created.
6. **Information updated:** Read-only log; cannot be edited or tampered with.
7. **Deletion / Archiving:** Cannot be cleared or truncated through the UI.
8. **Public impact:** None (internal governance only).
9. **Drafts / Previews:** N/A.
10. **Validations & restrictions:** Personal passwords, inquiry messages, and secret tokens are stripped from log entries.
11. **Dependencies:** `EditorialAudit` model.
12. **Current problems & limitations:** Displays actor as an opaque 24-character hexadecimal ObjectId (e.g., `editor 67123...`) rather than resolving to the user's real display name or email address!

#### 16. Account Security Desk (`/studio/account`)

1. **What it does:** Allows the currently authenticated editor to change their password securely.
2. **Why college needs it:** Essential self-service security hygiene to prevent credential compromise.
3. **Roles permitted:** Any authenticated editor.
4. **Information viewed:** Minimal password update form.
5. **Information created:** Password update event.
6. **Information updated:** Sets new bcrypt-hashed password, increments `credentialVersion`, and terminates all active sessions.
7. **Deletion / Archiving:** N/A.
8. **Public impact:** None.
9. **Drafts / Previews:** N/A.
10. **Validations & restrictions:** Requires valid current password; new password must be at least 14 characters long.
11. **Dependencies:** `EditorialUser`, `EditorialSession`.
12. **Current problems & limitations:** Very basic form; does not show active session count, last sign-in time, or user role details.

---

## 5. Roles and Permissions Overview

### 5.1 Role Definitions

The Studio supports four database role values mapped to two modern interface roles:

- `WebsiteEditor` (includes legacy `Editor`)
- `WebsiteAdmin` (includes legacy `Admin`)

```mermaid
graph TD
    User["Editorial User"] --> Role{"Core Role"}
    Role -->|WebsiteEditor| BasePerms["Draft & Edit Content<br/>Submit for Review<br/>Account Password"]
    Role -->|WebsiteAdmin| AdminPerms["Base Perms +<br/>Approve & Publish<br/>Schedule Releases<br/>Archive Content<br/>Activity Audit Log<br/>Admissions Status Review"]

    User --> Flags{"Capability Flags"}
    Flags -->|inquiryAccess| InqPerm["View Contact Inquiries<br/>Add Internal Notes"]
    Flags -->|recruitmentAccess| RecPerm["View Job Applications<br/>Download Candidate CVs"]
    Flags -->|supportAccess| SuppPerm["Manage Support Tickets<br/>Download Bug Screenshots<br/>Assign & Reply"]
```

### 5.2 Session Management & Security Isolation

- **No Shared Passwords:** Each editor has their own named account.
- **Immediate Revocation:** If an account's `enabled` field is set to `false`, access is cut off on the very next request.
- **Session Busting:** Password modification increments `credentialVersion`, instantly invalidating all existing cookies.
- **Fail-Closed API Security:** Every API endpoint in `/api/editor/*` calls `requireEditor()` or `requirePrivateAccess()`. Unauthenticated requests receive HTTP 401; unauthorized roles receive HTTP 403.

---

## 6. Existing Navigation Structure

### 6.1 Current Navigation Layout

Navigation is currently implemented as a single horizontal wrapping flexbox bar rendered at the top of every Studio page:
`apps/web/src/components/layout/studio-navigation.tsx`

```tsx
const links = [
  ['Overview', '/studio'],
  ['News', '/studio/news'],
  ['Gallery', '/studio/gallery'],
  ['Programs', '/studio/programs'],
  ['People', '/studio/directory/faculty'],
  ['Vacancies', '/studio/directory/vacancies'],
  ['FAQs', '/studio/faqs'],
  ['Settings', '/studio/settings'],
  ['Account', '/studio/account'],
  ...(admin ? [['Activity', '/studio/activity']] : []),
  ...(inquiry ? [['Inquiries', '/studio/inquiries']] : []),
  ...(recruitment ? [['Recruitment', '/studio/recruitment']] : []),
  ...(support ? [['Support', '/studio/support']] : []),
];
```

### 6.2 The "Missing Routes" Dilemma

Four major production modules are **completely missing** from the Studio navigation bar:

1. **`/studio/notices` (Urgent Announcements)** — Crucial for emergency banners, closures, and exam notices!
2. **`/studio/admissions` (Admissions Content & Intake Policy)** — Controls intake availability!
3. **`/studio/legal/privacy` (Privacy Policy)** — Mandatory legal compliance!
4. **`/studio/legal/terms` (Terms of Use)** — Mandatory institutional policy!

**Usability Consequence:** A staff member logged into the Studio has no visible navigation link to access Announcements or Admissions. They must either return to the home dashboard and hunt for a tiny text card in the grid, or type the exact URL into their browser bar. Furthermore, when visiting `/studio/notices`, no item in the navigation bar is highlighted, leaving the user disoriented.

---

## 7. All Major Content Management Workflows

### Workflow 1: Signing In & Accessing the Dashboard

- **Starting Point:** Operator opens `http://localhost:3000/studio`.
- **Steps Required:**
  1. Enters email address.
  2. Enters password.
  3. Clicks "Sign in".
  4. Page refreshes to display welcome banner and summary metrics cards.
- **Difficulties:** No "Remember me" option; 8-hour session expiration requires logging in daily; no indicator of which permissions are active until viewing the tools grid.
- **Technical Complexity:** Low for login, but error messages like `UNAUTHORIZED` or `RATE_LIMITED` feel technical.
- **Recommended Improvement:** Clean branded card with role pill, quick-action shortcuts, and a clear breakdown of pending reviews.

### Workflow 2: Creating and Publishing a News Article

- **Starting Point:** Studio Dashboard -> Click "News" in top navigation (`/studio/news`).
- **Steps Required:**
  1. Click "Create article" button.
  2. Type article title.
  3. Manually construct URL slug matching regex pattern (e.g., `science-fair-2026`).
  4. Select News Type from dropdown.
  5. Select Category.
  6. Type short excerpt.
  7. Decide between plain text or checking "Use rich content".
  8. If plain text: type body with double line breaks. If rich content: click "Add block" repeatedly to assemble paragraphs and headings.
  9. Select cover image from a text dropdown of alt-tags.
  10. Set publication date using datetime picker.
  11. Type internal source approval reference.
  12. Uncheck "Development/test content" (checked by default!).
  13. Click "Save draft".
  14. If Editor: Click "Send for review". If Admin: Check "I have verified facts..." and click "Approve & publish".
- **Difficulties:** If the user forgets to uncheck "Development/test content", publishing fails with an obscure error; slug regex errors trigger native browser popups; cover image dropdown gives no visual preview.
- **Technical Complexity:** High (regex, rich block trees, timezone strings, approval checkboxes).
- **Recommended Improvement:** Auto-slug generation from title; visual media picker modal; smart status stepper (Draft -> In Review -> Published); remove the "Development content" trap for authenticated staff.

### Workflow 3: Editing an Existing Story & The "Draft Withdrawal" Trap

- **Starting Point:** `/studio/news` -> Click an article link -> `/studio/news/[id]`.
- **Steps Required:**
  1. User notices a minor typo in a live, published news article.
  2. Corrects the word in the textarea.
  3. Clicks "Save draft" (the primary prominent button).
- **Critical Usability Defect ("The Draft Trap"):** In the current architecture, clicking "Save draft" updates the record to `state: 'draft'`. Because the public site query enforces `state: 'published'`, **the live article vanishes immediately from the college website!** If an editor fixes a spelling mistake and leaves for lunch, the public article is gone until an administrator re-opens the article, checks the verification box, and re-publishes it.
- **Recommended Improvement:** Implement modern SaaS staging: Published content remains live while an unapproved working revision is being edited. The live version is only updated when changes are explicitly published.

### Workflow 4: Managing Gallery Albums & Photographs

- **Starting Point:** `/studio/gallery` -> Click an album -> `/studio/gallery/[id]`.
- **Steps Required:**
  1. Operator views album details form at top of page.
  2. Scrolls down to find the "Photographs & captions" section.
  3. Finds a blank "Add a photograph" form.
  4. Selects image from dropdown.
  5. Enters photo title, alt text, caption, sort order number, and source reference.
  6. Clicks "Save draft" on the photo form.
  7. Page refreshes. To add photo #2, user scrolls all the way past photo #1's form to find the blank form again.
  8. If the album has 20 photos, the page renders **21 complete separate form components** stacked vertically in a massive 15,000-pixel scroll!
- **Difficulties:** Overwhelming vertical length; no batch upload; impossible to drag-and-drop to re-order photos; accidental clicks on the wrong photo's save button.
- **Recommended Improvement:** Grid-based photo manager with drag-and-drop re-ordering, thumbnail cards, and an slide-over editing drawer for captions and alt text.

### Workflow 5: Updating Homepage Content & Contact Information

- **Starting Point:** `/studio/settings`.
- **Steps Required:**
  1. Page opens completely blank under the dropdown.
  2. User selects "Contact and social links" or "Home introduction and features".
  3. User **must click the secondary button "Load settings"** to fetch data.
  4. To update office hours, user must type text formatted with pipe delimiters:
     `Mon - Fri | 8:00 AM - 3:00 PM`
  5. To update social links, user must type:
     `Facebook | https://facebook.com/scottcollege`
  6. To set the homepage logo or hero picture, user must manually paste a 24-character hexadecimal MongoDB ObjectId (e.g., `6ad107103682e8524d6c7561`) copied from elsewhere.
  7. Clicks "Save settings draft".
  8. Live contact details and hours vanish from the public website until an Admin checks the approval box and clicks "Approve settings".
- **Difficulties:** Missing the pipe character `|` crashes form validation; pasting raw ObjectIds is totally foreign to non-technical users; manual "Load" button is redundant and confusing.
- **Recommended Improvement:** Multi-row key-value table builder for hours and socials with dedicated label and value input fields; visual image picker for logo and hero banner; automatic loading on tab switch.

---

## 8. Database and API Relationships

### 8.1 Database Collections Architecture

The website and studio share 18 Mongoose models in `apps/web/src/models/index.ts`:

```mermaid
erDiagram
    EditorialUser ||--o{ EditorialSession : "authenticates"
    EditorialUser ||--o{ NewsArticle : "authors / approves"
    EditorialUser ||--o{ Program : "approves"
    EditorialUser ||--o{ GalleryAlbum : "approves"
    EditorialUser ||--o{ FacultyProfile : "approves"
    EditorialUser ||--o{ AssetRecord : "approves"
    EditorialUser ||--o{ EditorialAudit : "records action"

    GalleryAlbum ||--o{ GalleryItem : "contains"
    AssetRecord ||--o{ GalleryItem : "provides media"
    AssetRecord ||--o{ NewsArticle : "cover image"
    AssetRecord ||--o{ Program : "illustration"
    AssetRecord ||--o{ FacultyProfile : "portrait"

    WebsiteRecord ||--o{ WebsiteRecordHistory : "revision history"
    SiteSetting ||--o{ SiteSettingHistory : "version history"

    ContactInquiry ||--o{ PrivateAccessAudit : "audits read"
    JobApplication ||--o{ PrivateAccessAudit : "audits read"
    SupportTicket ||--o{ PrivateAccessAudit : "audits read"
    AdmissionApplication ||--o{ AdmissionChallenge : "verifies"
```

### 8.2 API Endpoint Registry & Contract Map

| Endpoint URL                              | Methods            | Auth Check                        | Request Body / Query Params                 | Database Models                        | Audit Action                  |
| :---------------------------------------- | :----------------- | :-------------------------------- | :------------------------------------------ | :------------------------------------- | :---------------------------- |
| `/api/auth/login`                         | POST               | Anonymous                         | `{ email, password }`                       | `EditorialUser`, `EditorialSession`    | Session created               |
| `/api/auth/logout`                        | POST               | Session                           | None                                        | `EditorialSession`                     | Session deleted               |
| `/api/editor/account/password`            | POST               | Any Editor                        | `{ currentPassword, newPassword }`          | `EditorialUser`, `EditorialSession`    | Password updated              |
| `/api/editor/activity`                    | GET                | WebsiteAdmin                      | `?page=1`                                   | `EditorialAudit`                       | Read only                     |
| `/api/editor/news`                        | GET, POST          | WebsiteEditor                     | `NewsDraft` schema                          | `NewsArticle`                          | `news-create`                 |
| `/api/editor/news/[id]`                   | GET, PATCH, DELETE | WebsiteEditor (Admin for publish) | `NewsDraft` + `action` + `confirmAccuracy`  | `NewsArticle`                          | `news-update`, `news-archive` |
| `/api/editor/news/categories`             | GET, POST          | WebsiteAdmin                      | `{ title, slug, sourceReference }`          | `NewsCategory`                         | `category-create`             |
| `/api/editor/programs`                    | GET, POST          | WebsiteEditor                     | `programDraftSchema`                        | `Program`                              | `program-create`              |
| `/api/editor/programs/[id]`               | GET, PATCH, DELETE | WebsiteEditor (Admin for publish) | `programDraftSchema` + `action`             | `Program`                              | `program-update`              |
| `/api/editor/gallery/albums`              | GET, POST          | WebsiteEditor                     | `GalleryAlbumDraft`                         | `GalleryAlbum`                         | `album-create`                |
| `/api/editor/gallery/albums/[id]`         | GET, PATCH, DELETE | WebsiteEditor                     | `GalleryAlbumDraft` + `action`              | `GalleryAlbum`                         | `album-update`                |
| `/api/editor/gallery/albums/[id]/photos`  | POST               | WebsiteEditor                     | `GalleryItemDraft`                          | `GalleryItem`                          | `photo-create`                |
| `/api/editor/gallery/photos/[id]`         | GET, PATCH, DELETE | WebsiteEditor                     | `GalleryItemDraft` + `action`               | `GalleryItem`                          | `photo-update`                |
| `/api/editor/directory/[kind]`            | GET, POST          | WebsiteEditor                     | `kind` ('faculty'/'vacancies') + schema     | `FacultyProfile`, `Vacancy`            | `directory-create`            |
| `/api/editor/directory/[kind]/[recordId]` | GET, PATCH, DELETE | WebsiteEditor                     | Schema + `action`                           | `FacultyProfile`, `Vacancy`            | `directory-update`            |
| `/api/editor/website/[kind]`              | GET, POST          | WebsiteEditor                     | `kind` ('notices'/'faqs'/'privacy'/'terms') | `WebsiteRecord`                        | `record-create`               |
| `/api/editor/website/[kind]/[id]`         | GET, PATCH, DELETE | WebsiteEditor (Admin for publish) | Content + `action` + `confirmAccuracy`      | `WebsiteRecord`                        | `record-update`               |
| `/api/editor/settings`                    | GET, PATCH         | WebsiteEditor (Admin for publish) | `{ key, value, action, confirmAccuracy }`   | `SiteSetting`                          | `settings-update`             |
| `/api/editor/admissions`                  | GET, PATCH         | WebsiteEditor (Admin for policy)  | Admissions content + policy toggle          | `SiteSetting` (key=admissions)         | `admissions-update`           |
| `/api/editor/admissions/review`           | POST, PATCH        | WebsiteAdmin                      | `{ reference, status, internalNote }`       | `AdmissionApplication`                 | `application-review`          |
| `/api/editor/inquiries`                   | GET, PATCH         | `inquiryAccess`                   | `?reference=&status=&page=`                 | `ContactInquiry`, `PrivateAccessAudit` | `inquiry-detail-read`         |
| `/api/editor/recruitment`                 | GET                | `recruitmentAccess`               | `?reference=`                               | `JobApplication`, `PrivateAccessAudit` | `recruitment-detail-read`     |
| `/api/editor/recruitment/resume`          | GET                | `recruitmentAccess`               | `?reference=` (Binary PDF output)           | `JobApplication`, `PrivateAccessAudit` | `resume-download`             |
| `/api/editor/support`                     | GET, PATCH         | `supportAccess`                   | `{ reference, status, publicReply, ... }`   | `SupportTicket`, `PrivateAccessAudit`  | `support-detail-read`         |
| `/api/editor/support/screenshot`          | GET                | `supportAccess`                   | `?reference=` (Binary Image output)         | `SupportTicket`, `PrivateAccessAudit`  | `screenshot-download`         |

---

## 9. Detailed UI/UX Usability Findings

### 9.1 Navigation & Information Architecture

- **Missing Hubs:** Announcements, Admissions, Privacy, and Terms are omitted from `StudioNavigation`.
- **Flat Layout:** All desks appear as peer links in a single wrap row, causing visual clutter as role capabilities increase.
- **Context Loss:** When drilling into `/studio/news/[id]` or `/studio/gallery/[id]`, the navigation bar remains identical with no breadcrumb trail in the top header.
- **Logout Isolation:** The "Sign out" button is located at the very bottom of the `/studio` dashboard page rather than in a persistent user profile menu in the global header.

### 9.2 Forms & Editing Experiences

- **Regex Enforcement:** URL slug fields use `<TextField pattern="[a-z0-9]+(-[a-z0-9]+)*">` without client-side helper assistance or automatic slugification from the title. Typing spaces or capital letters prevents form submission with standard browser validation popups.
- **Raw Timezone Strings:** Published and expiry dates show raw UTC+05:00 Pakistan strings or require manual ISO datetime inputs.
- **Pipe Delimiters (`|`):** Users editing office hours or social links must know how to type vertical bar characters on their keyboards.
- **Monolithic Pages:** Forms do not group fields into logical panels (e.g., General Information, Media, Publishing, SEO). Everything is rendered in a single vertical stack.

### 9.3 Tables & Data Presentation

- **Absence of Real Data Tables:** Content lists (News, Programs, Gallery) are rendered as raw `div.news-desk-list` elements containing title links and a badge. There are no tabular columns for Author, Created Date, Last Modified, or Actions.
- **No Search or Filters:** On `/studio/news`, `/studio/programs`, and `/studio/gallery`, there is no keyword search input or status filter tab. Finding an older article requires clicking "Next records" page-by-page.
- **Empty Default State:** Desks like FAQs, Notices, Settings, Inquiries, Recruitment, and Activity load completely blank until the user discovers and clicks a "Load" button.

### 9.4 Visual Presentation & Styling Disconnect

- **CSS Gating:** In `apps/web/src/app/public-premium.css`, styles are scoped with `body:not(:has(.studio-workspace))`. The studio deliberately strips away the college's typography scale, polished cards, and button interaction states.
- **Styling Bleed:** The Studio inherits basic browser defaults from `globals.css` with minimal overrides in `refinements.css`. Text areas look like generic grey boxes; tables have basic borders; typography lacks editorial hierarchy.

### 9.5 Feedback, Validation & Error Handling

- **Cryptic Error Messages:** Validation errors return server exceptions (e.g., `optimisticConcurrency: VersionError` or `CastError: Cast to ObjectId failed`).
- **Transient vs Inline Feedback:** Success notifications appear as simple text paragraphs (`<p role="status">`) below action buttons, which easily get lost on long pages.
- **Confirmation Overload:** The unsaved changes modal (`EditorChanges`) triggers on any link click if an input value was changed, even if the user already clicked "Save draft" and is waiting for the server response.

### 9.6 Accessibility (WCAG 2.1 AA Evaluation)

- **Positive:** Focus management in native confirmation modals wraps Tab navigation correctly (`dialog-focus.ts`); ARIA alertdialog semantics are used.
- **Issues:** High reliance on color alone for badge states in some views; dropdown text sizes in `Select` elements fall below 14px on mobile devices; touch targets on table action buttons (`variant="text"`) lack standard 44px hit areas on touchscreens.

---

## 10. Difficult and Confusing Functionality (The "Friction Catalog")

| Friction Point                  | Location in Codebase                                        | Technical Reason                                                                          | Human Impact on College Staff                                                                                                            |
| :------------------------------ | :---------------------------------------------------------- | :---------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------- |
| **Manual "Load" Buttons**       | `website-desk.tsx`, `settings-desk.tsx`, `inquiry-desk.tsx` | Components initialize with empty arrays (`rows: []`) and await explicit fetch trigger.    | Users open a page, see a completely blank card, assume the system is empty or broken, and do not realize they must click "Find records". |
| **Pipe Delimiter (`\|`)**       | `settings-desk.tsx:83-92`                                   | `pairs()` splits string by `\|` to parse label/value pairs.                               | Staff cannot update college office hours without syntax errors ("Use a label, a vertical bar and its value on each line").               |
| **Raw MongoDB ObjectIds**       | `settings-desk.tsx:107-108`, `news-editor.tsx`              | Models expect 24-char hex ObjectIds for `logoAssetId` and `heroAssetId`.                  | Non-technical staff have no idea what `6ad107103682e8524d6c7561` means and cannot change the homepage logo or hero picture.              |
| **The "Draft Withdrawal Trap"** | `news-editor.tsx:69-71`, `settings-desk.tsx:166`            | Updating an item resets `state = 'draft'`, failing public filter `state === 'published'`. | Fixing a typo unpublishes live news, contact details, or programs from the public website until an Admin re-approves.                    |
| **Regex Slug Traps**            | `news-editor.tsx:150`, `website-desk.tsx:260`               | HTML5 `pattern="[a-z0-9]+(-[a-z0-9]+)*"` with no auto-generation.                         | Typing "Admissions 2026!" prevents form submission with generic browser warning.                                                         |
| **Multi-Form Stacking**         | `gallery/[id]/page.tsx:53-61`                               | Loops over photo records and renders full `GalleryPhotoEditor` instances.                 | Editing an album with 15 photos creates a 15,000px tall page with 16 separate save buttons.                                              |
| **Hidden Desks**                | `studio-navigation.tsx:17-31`                               | Notices, Admissions, Privacy, and Terms are not in the links array.                       | Staff cannot find the announcement banner or admissions intake controls in the navigation bar.                                           |
| **Development Flag Trap**       | `news-editor.tsx:333`, `program-editor.tsx:112`             | Checkbox `developmentOnly` defaults to `true` in non-prod environments.                   | Editors create content, Admin clicks publish, but it fails because "Publication requires non-development content".                       |
| **Raw Opaque User IDs**         | `activity-desk.tsx:66`                                      | Renders `actorId` ObjectId directly from `EditorialAudit`.                                | Admins inspecting the audit log see `editor 67123...` instead of "Umar Azam" or "Principal Office".                                      |

---

## 11. Accessibility and Responsive Audit

### 11.1 Responsive Viewport Testing (360px to 1440px)

- **1440px Desktop:** Forms are excessively wide (spanning full container), making line lengths in textareas too long for comfortable reading. Action buttons are scattered.
- **1024px Tablet:** Horizontal navigation wraps into an awkward two-line block with uneven button spacing.
- **768px Small Tablet:** Tables in Inquiry and Support desks cause horizontal container blowout, requiring full-page scrolling.
- **390px / 360px Mobile:** Monolithic forms require hundreds of swipes; modal confirmation buttons take up more than half the vertical screen height; rich content block controls overlap.

---

## 12. Recommended Simplifications

### 12.1 What Can Safely Disappear from Routine Editorial View

1. **Raw MongoDB ObjectIds:** Replace all text inputs for asset IDs with visual thumbnail selectors.
2. **Pipe Delimiters (`|`):** Replace pipe-delimited textareas with structured two-column dynamic row tables ("Day / Label" and "Hours / Value") with "+ Add Row" buttons.
3. **Manual Slug Regex Inputs:** Generate slugs automatically in real time from the title using clean lowercase hyphens, while keeping an optional "Edit URL slug" lock for advanced users.
4. **"Load" Buttons:** Remove all manual fetch buttons. Pages should automatically load data on mount with clean skeleton loading states.
5. **Raw Pakistan Timezone Offsets:** Present datetime inputs with standard date and time selectors displaying friendly local time ("11 Nov 2026, 2:30 PM PKT").
6. **Development Content Checkbox:** Automatically manage environment flags on the server based on environment configuration rather than exposing a checkbox to college staff.

### 12.2 What Must Remain Accessible to Authorized Advanced Users

1. **Audit Logs:** Full metadata audit history must remain accessible to `WebsiteAdmin` under an "Audit & Governance" section.
2. **Point-in-Time Revisions:** The ability to inspect and rollback to prior versions of FAQs, notices, settings, and legal policies.
3. **Institutional Verification Checkboxes:** For legal policies and admissions cycles, mandatory compliance signoffs must be preserved for administrators.
4. **Granular Submission Capability Gates:** Inquiry, recruitment, and support privacy isolation must be preserved.

---

## 13. Proposed Premium Dashboard Information Architecture

### 13.1 Global Navigation Hierarchy (Modern SaaS Sidebar)

Instead of the flat horizontal bar, the redesigned Studio will feature a **collapsible modern sidebar** organized into four intuitive functional zones:

```mermaid
graph LR
    subgraph Global Shell
        Sidebar["Collapsible Sidebar"]
        Header["Global Header (Search, Breadcrumbs, User Menu)"]
    end

    Sidebar --> Sec1["1. OVERVIEW"]
    Sec1 --> D1["Dashboard Home (/studio)"]

    Sidebar --> Sec2["2. EDITORIAL CONTENT"]
    Sec2 --> C1["News & Updates (/studio/news)"]
    Sec2 --> C2["Academic Programs (/studio/programs)"]
    Sec2 --> C3["Campus Gallery (/studio/gallery)"]
    Sec2 --> C4["Faculty Directory (/studio/directory/faculty)"]
    Sec2 --> C5["Career Vacancies (/studio/directory/vacancies)"]
    Sec2 --> C6["Announcements & Banners (/studio/notices)"]
    Sec2 --> C7["Frequently Asked Questions (/studio/faqs)"]

    Sidebar --> Sec3["3. OPERATIONS & INBOX"]
    Sec3 --> O1["Admissions Hub (/studio/admissions)"]
    Sec3 --> O2["Contact Inquiries (/studio/inquiries)*"]
    Sec3 --> O3["Recruitment Applications (/studio/recruitment)*"]
    Sec3 --> O4["Website Support Desk (/studio/support)*"]

    Sidebar --> Sec4["4. GOVERNANCE & SETTINGS"]
    Sec4 --> S1["Website Settings (/studio/settings)"]
    Sec4 --> S2["Legal Policies (/studio/legal)"]
    Sec4 --> S3["Activity Audit Log (/studio/activity)**"]
    Sec4 --> S4["My Account Security (/studio/account)"]
```

_\* Visible only to users with explicit capability flags (`inquiryAccess`, `recruitmentAccess`, `supportAccess`)._  
_\*\* Visible only to `WebsiteAdmin`._

---

## 14. Proposed Navigation and Page Layouts

### 14.1 Dashboard Home (`/studio`)

- **Top Greeting & Quick Stats:** "Good morning, Principal Office." Displays live operational counters:
  - **Live Published Items** (total approved content items).
  - **Items Awaiting Review** (actionable items submitted by editors).
  - **Unread Inquiries** (with capability gate).
  - **Received Support Tickets** (with capability gate).
- **Action Shortcuts:** "New Article", "New Announcement", "New Photo Album".
- **Pending Review Queue:** A dedicated table showing drafts currently in `state: 'review'`, allowing administrators to review and approve in one click without hunting through menus.

### 14.2 Unified Collection View Layout (DataGrid Standard)

Every collection desk (News, Programs, Gallery, Faculty, Vacancies) will follow a standardized SaaS DataGrid layout:

- **Top Bar:** Page title, item count, and primary "+ Create New" button.
- **Filter Toolbar:**
  - Real-time instant search input.
  - Status Tab Bar: `All`, `Published`, `Drafts`, `In Review`, `Archived`.
  - Category / Department dropdown filter.
- **Interactive Table:**
  - Columns: Title & Link, Category / Department, Author / Submitter, Last Updated, Status Badge, Quick Actions (`...` menu: Edit, Preview, Archive).
  - Clean pagination controls with page size selector.

### 14.3 Unified Document Editor Layout

Every editing screen (News, Programs, Faculty, Vacancies) will follow a two-column or tabbed workspace:

- **Sticky Top Action Bar:** Document title, status badge, "Discard Changes", "Save Draft", and "Approve & Publish" buttons.
- **Main Column (70%):** Core content fields (Title, Auto-generated Slug, Excerpt, Rich Body Editor with visual toolbar).
- **Sidebar Column (30%):** Categorization, Cover Media picker with visual thumbnail, Publishing schedule (Pakistan local time), and Source Reference box.

### 14.4 Media Drawer & Visual Picker Component

- Replaces blind text dropdowns with a slide-over modal drawer:
  - Grid of approved campus photos with thumbnails, dimensions, and alt text.
  - Search by alt text or keyword.
  - Clicking an image instantly selects it and displays a thumbnail preview in the editor.

---

## 15. Suggested Reusable Components

To ensure design consistency and eliminate duplicate code, the redesigned Studio will introduce a modular admin component system:

1. `StudioSidebar`: Collapsible, role-aware navigation sidebar with notification badges.
2. `StudioHeader`: Sticky breadcrumb bar with global search, environment pill, and user profile avatar dropdown.
3. `DataTable<T>`: Reusable, accessible table with sortable column headers, empty states, and pagination.
4. `StatusBadge`: Unified status pill rendering colors and text (`Draft`, `Review`, `Published`, `Archived`, `Scheduled`).
5. `MediaPickerModal`: Visual image selection drawer connecting directly to `approvedMediaFile`.
6. `KeyValueBuilder`: Dynamic two-column row editor for office hours, social links, and features (replacing pipe strings).
7. `ActionActionBar`: Fixed bottom/top action toolbar for long forms with dirty-state indicator.
8. `RevisionHistoryDrawer`: Slide-over timeline showing previous document snapshots with one-click restore.

---

## 16. Recommended User Experience Improvements

1. **Non-Destructive Live Editing:** When an administrator edits a published article or setting, the published version remains live on the website while a working draft is modified. The live site is updated only when "Publish Changes" is clicked.
2. **One-Click Automated Slugs:** As the user types an article title, a clean, URL-safe slug is automatically generated in real time (e.g., "Annual Sports Gala 2026" -> `annual-sports-gala-2026`).
3. **Human-Friendly Date Selection:** Simple date-picker with time dropdowns explicitly marked "Pakistan Standard Time (PKT)".
4. **Visual Media Selection:** Direct thumbnail cards replace raw ObjectId inputs and text dropdowns.
5. **Instant Live Search:** Immediate filtering across all collection tables without manual page reloads or "Load" buttons.

---

## 17. Features that Must Remain Unchanged

The redesign must strictly preserve the following security, architectural, and governance rules:

1. **Authentication Security:** 96-character cryptographic tokens, `HttpOnly` / `SameSite=Strict` cookies, and credential versioning invalidation.
2. **Two-Tier Approval Authority:** Editors can only draft and submit for review; only `WebsiteAdmin` can approve and publish public content.
3. **Database Collection Boundaries:** No merging of website models into ERP collections; the two applications remain completely separate.
4. **Confidential Submission Isolation:** Contact inquiries, recruitment resumes, and support tickets must strictly retain their capability gates and `select: false` privacy protections.
5. **Mutation Audit Logging:** Every POST, PATCH, and DELETE must continue recording to `EditorialAudit` and `PrivateAccessAudit`.
6. **Public Filtering Rule:** The `publicFilter` query (`state: 'published'`, `needsVerification: false`, `developmentOnly: false`, `approvedAt`, `approvedBy`) must never be bypassed.
7. **Local Storage Media Storage:** Binary files remain stored securely on disk in `.local/media`, protected by approval checks and SHA-256 validation.

---

## 18. Security, Data Integrity & Project Boundaries

- **Zero Data Loss:** All existing records, revision histories, and audit logs stored in MongoDB must be preserved with 100% fidelity.
- **Fail-Closed API Protection:** The redesign will modify only presentation components and user workflows. Backend route handlers will retain their existing input validation schemas (`zod`).
- **No ERP Contamination:** The Studio remains the editorial management system for the public website. No ERP student, teacher, fee, or examination modules will be introduced here.

---

## 19. Implementation Risks and Dependencies

| Risk                             | Severity | Impact                                                                                                                   | Mitigation Strategy                                                                                                    |
| :------------------------------- | :------- | :----------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- |
| **Breaking Existing E2E Tests**  | High     | Playwright regression tests in `apps/web/tests/website-e2e/studio.spec.ts` rely on specific button labels and selectors. | Update selectors systematically or maintain data-testid attributes; run test suite continuously during UI refactoring. |
| **Unsaved Changes Interception** | Medium   | Users might lose entered content if route navigation isn't guarded.                                                      | Enhance `EditorChanges` to support automatic local draft retention in memory and gentle modal confirmation.            |
| **CSS Scope Conflicts**          | Low      | New admin dashboard styles could leak into public website layouts.                                                       | Keep the studio styles encapsulated within a dedicated `.studio-workspace` or CSS module hierarchy.                    |
| **Media Pipeline Coupling**      | Medium   | Users expecting drag-and-drop file upload might be confused by pre-approved asset selection.                             | Provide a clear, friendly "Pre-Approved Media Library" interface explaining the college's digital asset governance.    |

---

## 20. Proposed Redesign Phases

```mermaid
graph TD
    P1["Phase 1: Shell & Information Architecture<br/>(Collapsible Sidebar, Header, Breadcrumbs, Missing Desks Added)"]
    P2["Phase 2: DataGrid & Collection Views<br/>(News, Programs, Gallery, Faculty, Vacancy Tables + Live Search)"]
    P3["Phase 3: Form Ergonomics & Component Modernization<br/>(Auto-Slugs, DatePickers, KeyValueBuilder, Remove Pipe Syntax)"]
    P4["Phase 4: Media Drawer & Visual Picker<br/>(Visual Thumbnail Grid, Dimension Previews, Replace ObjectIds)"]
    P5["Phase 5: Operations & Governance Refinement<br/>(Inquiries, Recruitment, Support, Admissions, Activity Desks)"]

    P1 --> P2
    P2 --> P3
    P3 --> P4
    P4 --> P5
```

---

## 21. Prioritized Improvement Roadmap

### Classification Framework

- **P0 (Critical Usability & Functional Blockers):** Issues causing data confusion, missing navigation, or public site drop-outs.
- **P1 (Important Simplifications):** Features removing unnecessary technical complexity for everyday staff.
- **P2 (Visual and Workflow Refinements):** Upgrading tables, responsive layouts, and design tokens.
- **P3 (Optional Future Enhancements):** Advanced bulk operations, export capabilities, and analytics.

| Priority | Issue / Recommendation                                | User Benefit                                                                                                 | Implementation Complexity | Affected Desks                                           |
| :------- | :---------------------------------------------------- | :----------------------------------------------------------------------------------------------------------- | :------------------------ | :------------------------------------------------------- |
| **P0**   | **Add Missing Desks to Navigation**                   | Staff can immediately find Announcements, Admissions, Privacy, and Terms without hunting.                    | Low                       | Navigation, Notices, Admissions, Legal                   |
| **P0**   | **Fix "Draft Withdrawal Trap"**                       | Live articles and settings don't accidentally disappear from the public website when an editor fixes a typo. | Medium                    | News, Settings, Programs, Gallery                        |
| **P0**   | **Remove Manual "Load" Buttons**                      | Pages load content automatically; eliminates the perception that the database is empty or broken.            | Low                       | FAQs, Notices, Settings, Inquiries, Recruitment, Support |
| **P1**   | **Replace Pipe Syntax (`\|`) with Key-Value Builder** | Staff can edit office hours and socials without memorizing syntax or crashing forms.                         | Medium                    | Settings                                                 |
| **P1**   | **Automatic Slug Generation**                         | Eliminates regex pattern errors; generates clean URLs automatically from titles.                             | Low                       | News, Programs, Gallery, Directory, FAQs, Notices        |
| **P1**   | **Replace Raw ObjectIds with Visual Media Picker**    | Staff can visually select logos, hero images, and portraits without touching hexadecimal strings.            | High                      | Settings, News, Programs, Gallery, Faculty               |
| **P1**   | **Redesign Gallery Album Photo Stack**                | Eliminates 15,000px vertical page with 20 forms; introduces photo grid with slide-over editor.               | High                      | Gallery                                                  |
| **P2**   | **Collapsible Sidebar Navigation**                    | Provides clean, modern SaaS layout with clear categorization and role-based visibility.                      | Medium                    | Global Studio Shell                                      |
| **P2**   | **Standardized DataGrids with Search & Status Tabs**  | Instant search, filtering by Draft/Review/Published, and sortable columns across all desks.                  | High                      | All Collection Desks                                     |
| **P2**   | **Resolve Actor ObjectIds in Activity Audit**         | Admins see real user names ("Umar Azam", "Admissions Office") instead of hex IDs.                            | Low                       | Activity Desk                                            |
| **P3**   | **Interactive Review Queue on Dashboard**             | Admins can approve pending submissions directly from the dashboard home.                                     | Medium                    | Dashboard Home                                           |

---

## 22. Questions Requiring Owner Decisions

Before commencing implementation of the proposed redesign, the following architectural and UX decisions require owner approval:

1. **Working Drafts vs. Single Document State:**
   - _Option A (Recommended):_ Implement a working draft buffer for published documents so editing a typo does not take the live article down from the public website.
   - _Option B (Existing):_ Keep the existing strict model where modifying any published record immediately reverts it to draft status, requiring administrator re-approval before it reappears on the public site.
2. **Sidebar Navigation Aesthetic:**
   - _Option A (Recommended):_ Modern dark academic navy sidebar (`#15364a`) with white/ivory text and gold/blue active pills, providing strong visual contrast between the Studio and the public site.
   - _Option B:_ Light ivory/surface sidebar (`#faf8f3`) matching the exact public marketing background.
3. **Online File Upload Capabilities:**
   - _Option A:_ Maintain the current security posture where browser file uploads are completely disabled, and media assets must be provisioned in `.local/media`.
   - _Option B (Future Feature):_ Introduce a secure, antivirus-scanned upload modal in the Studio for authorized staff.
4. **News Rich Content Strategy:**
   - _Option A (Recommended):_ Provide a simplified, clean WYSIWYG / Markdown editor with formatting buttons (Bold, Italic, Headings, Bullet Lists, Quotes) that automatically compiles to sanitized rich blocks.
   - _Option B:_ Retain the current discrete block builder fieldsets.

---

## 23. Suggested Acceptance Criteria for a Future Implementation

When authorized to implement the redesign, the work should be validated against the following acceptance criteria:

1. **Navigation Completeness:** Every accessible desk (including Announcements, Admissions, Privacy, and Terms) must be reachable via the primary sidebar, with active route indicators highlighting correctly.
2. **Automatic Data Loading:** Navigating to FAQs, Notices, Settings, Inquiries, Recruitment, or Activity must immediately display data without requiring a manual "Load" click.
3. **No Technical Syntax Traps:** No non-technical user input should require pipe characters (`|`), raw regex matching, or 24-character hexadecimal ObjectIds.
4. **Data Integrity & Security:** All 27 existing API contracts, database schemas, cryptographic session checks, and audit logging hooks must continue to function without data loss.
5. **Zero Test Regressions:** All unit tests, integration tests, and Playwright end-to-end test suites (`apps/web/tests`) must pass cleanly.
6. **Responsive Fluidity:** Every screen must be fully functional and readable without horizontal blowout across viewports: 360px, 390px, 768px, 1024px, and 1440px.

---

_End of Complete Editorial Studio Audit, Usability Investigation & SaaS Redesign Specification._
