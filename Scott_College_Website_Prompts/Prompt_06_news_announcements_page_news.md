# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 06 — NEWS & ANNOUNCEMENTS PAGE `/news`

Create a fully functional editorial news hub backed by MongoDB and CMS. News is not just static cards or gallery thumbnails. Build featured story, category filters, full-text/keyword search (safe indexed queries), optional date/archive filters, featured/pinned official notices, pagination, and individual article links. News types: college news, academic announcements, admissions updates, achievements (only verified), events and notices. Support article scheduling and draft/review/published workflow via editor, but only published and effective-date items are visible publicly.

Each card: genuine cover image, category, publication date, short factual excerpt, descriptive title and link. Query parameters encode search/filter/page and survive refresh and browser back. Display clear empty/no-result, error/retry and loading states; never seed fake 'latest news' as an official college announcement. Design a strong editorial layout in the global light design system.

API/CMS requirements: `GET /api/news` with query/limit/page, indexes, published-only enforcement, sanitized slugs, and private protected CRUD endpoints for editor. Support timezone-aware dates. Acceptance: filter/search/pagination functional, draft never leaks, CMS published article appears without code edits, mobile and keyboard navigation work, automated happy-path and failure tests pass.

---
