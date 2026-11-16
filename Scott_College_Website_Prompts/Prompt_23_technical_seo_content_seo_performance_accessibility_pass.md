# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 23 — TECHNICAL SEO, CONTENT SEO, PERFORMANCE & ACCESSIBILITY PASS

Perform a site-wide professional SEO and quality implementation pass—not a generic checklist. Inspect ALL completed public URLs and repair weaknesses. Set canonical host after confirmation; configure Next.js Metadata API, unique descriptive titles/meta descriptions, reasonable Open Graph/Twitter cards (with real authorized images), correct favicon/app icons, `robots.ts`, XML sitemap including ONLY indexable published URLs, `lastmod` from real updates, semantic headings, page-specific breadcrumbs and appropriate structured data (CollegeOrUniversity/Organization, BreadcrumbList, Article/NewsArticle, Course, JobPosting as applicable). Do not add false star ratings, misleading schema or fake content to 'boost rankings'. Verify internal linking, search index controls for admissions tracking, website studio, form confirmation pages and unpublished content. Create an explicit historic URL redirect map from old `/index/...` paths to new paths; don't redirect all invalid pages to homepage. Prevent duplicate content between www/apex and trailing slash variants with configured canonical behavior.

Performance targets: Core Web Vitals LCP <= 2.5s, INP <= 200ms, CLS <= .1 at the 75th percentile when real field measurement is available. For lab audits use Lighthouse and document actual mobile and desktop scores, device and environment; aspirational 90+ performance/accessibility/best-practices/SEO where feasible but NEVER falsify reports. Use responsive sizes, `next/image`, correct image dimensions, font optimization, minimal client JS, streaming/suspense thoughtfully, caching and revalidation, compressed assets and loading state without layout shifts. Measure the cost of animations and third-party map/widgets.

Accessibility audit: axe + manual keyboard tests; meaningful focus order and indicators; WCAG 2.2 AA checks for landmarks, headings, forms, notifications, menu, dialog, lightbox, carousel (if any), error summaries, image alt, contrast, zoom and reduced motion. Run a crawler for broken internal links. Cross-browser check Chromium, Firefox and WebKit. Improve content readability and local search relevance naturally without keyword stuffing. Analytics only if configured with approved privacy/cookie behavior; do not claim active production Search Console unless credentials are supplied.

DELIVERABLES: `docs/SEO_AUDIT.md`, `docs/ACCESSIBILITY_REPORT.md`, `docs/PERFORMANCE_REPORT.md`, `docs/REDIRECTS.md`, implementation fixes and reproducible test commands. Each issue marked fixed, pending institution input, or known technical limitation. Acceptance: crawler has no unexpected broken pages, metadata correct, public sitemap clean, published-only indexation, tests/measurements documented.

---
