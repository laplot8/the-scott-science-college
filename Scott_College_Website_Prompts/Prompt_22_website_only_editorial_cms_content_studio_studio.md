# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 22 — WEBSITE-ONLY EDITORIAL CMS / CONTENT STUDIO `/studio`

Implement a professional restricted content studio needed to make the PUBLIC website independently maintainable. This is NOT the future college ERP portal. Editors should not see or control attendance, tuition fees, school accounts, academic results, teacher salaries or ERP users.

Roles: WebsiteAdmin and WebsiteEditor; optional content-specific permission for admissions/HR/complaints because those workflows contain PII. Authentication with hashed credentials or standards-compliant auth provider, secure HttpOnly cookies, session expiry, CSRF protection if applicable, login abuse protection, protected APIs and server authorization on EACH data access. Support bootstrap admin through a local environment-driven setup/CLI, not publicly available registration. Provide logout, password update or account management safely. Restrict private data downloads to authorized staff; never expose raw PII in public APIs.

CMS functional areas: dashboard of WEBSITE content (counts of drafts, published posts and unread inquiries); News editor (rich text sanitizer, media, preview, drafts, publish/schedule/unpublish); Program listings and details; Gallery albums and image metadata; faculty entries; public announcements; FAQs; vacancies and received applications; contact inquiries and support ticket statuses; admissions review/status updates; site settings (contact details, social links, SEO defaults). Provide confirmations before destructive/archive operations, autosave or honest save state, revision history or at least auditable changes, timestamps and user attribution, sensible validation, sorting, filters, pagination and real empty/loading/error states. No giant back office scope creep.

Provide a local seed script with **clearly labeled demo content** separate from approved live college content, and a documented content-approval workflow. Treat personally identifiable submissions as confidential and support cleanup/retention. Test unauthorized page/API access, role boundaries, CRUD, safe rich text rendering, editorial preview, publishing, uploads and cache invalidation. Studio must be `noindex`, excluded from public sitemap, and not linked in the public header. Do not include default credentials in repository.

ACCEPTANCE: an authorized content editor can create a draft article, review and publish it, and observe live public changes without code edits; an unauthenticated user cannot access editorial data or protected APIs; private inquiries remain private.

---
