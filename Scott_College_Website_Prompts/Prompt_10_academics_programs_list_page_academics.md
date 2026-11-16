# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 10 — ACADEMICS / PROGRAMS LIST PAGE `/academics`

Create a modern academic-program discovery page. Audit the original course offerings: F.Sc Pre-Medical, F.Sc Pre-Engineering, ICS combinations, FA, FA (IT), ADP Arts, BS Sciences and BS IT/CS/SE appear on the old site. Do not assume all programs are currently offered or which university awards a qualification: require verification. Represent each approved program in MongoDB with title, category, summary, confirmed duration, eligibility, subjects/combinations, board/university affiliation (if confirmed), intake status, hero image, SEO slug and ordering. Missing information is shown as 'Contact admissions for details', not fabricated.

Features: search, category filters (Intermediate, Associate Degree, Undergraduate only if verified), consistent program cards, 'View Details' and 'Ask About Admission' CTAs, scholarship note only if verified. Provide a friendly no-results state and no duplicates. Make SEO pages indexable, SSR text accessible, responsive grid and clear academic information architecture.

Acceptance: filters and links are functional, data comes from approved MongoDB records, editing a program updates listings, status gating works, accessible responsive design and tests pass.

---
