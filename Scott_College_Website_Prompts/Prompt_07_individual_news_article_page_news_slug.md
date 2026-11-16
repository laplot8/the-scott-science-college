# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 07 — INDIVIDUAL NEWS ARTICLE PAGE `/news/[slug]`

Build one reusable dynamic News detail template. Show headline, category, date, optional author label only if verified, lead image with credit where required, accessible rich text body, accessible links/media, share actions using real Web Share API when supported and copy-URL fallback, related articles, breadcrumbs and back-to-news link. Safe rich-content rendering with a strict allowlist; no raw unsafe HTML; handle embedded media with permissions and responsive aspect ratios. Provide draft/expired/unpublished 404, not internal API leakage.

Unique dynamic metadata, OpenGraph image, canonical, NewsArticle/Article JSON-LD only when valid (author/publisher/date accurate), image alt and structured breadcrumbs. Preview of drafts must require authenticated editor session and be noindex. Add content freshness/edit date if applicable; avoid arbitrary timestamps. Tests: valid slug, invalid slug, unapproved content rejection, direct URL refresh, social meta, mobile images, safe content sanitization.

---
