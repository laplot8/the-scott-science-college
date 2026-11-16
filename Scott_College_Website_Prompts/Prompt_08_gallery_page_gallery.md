# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 08 — GALLERY PAGE `/gallery`

Create a visually exceptional but fast curated campus gallery using real authorized college photographs. Inspect old gallery photos and group into verified albums such as Farewell, Sports, Welcome Events, Academic Activities or Labs if images actually support those labels. Eliminate old nonsensical labels (`asd`, `WC`, `supports1`) and repeated duplicate files. Every album and image must have proper title, alt, caption, event date when known, attribution/consent status and sorting order.

Features: category tabs and album filtering, responsive aspect-aware masonry/grid, image pagination/load-more if needed, keyboard-operable accessible lightbox with next/previous, close, ESC and focus trap/return; swipe gestures on mobile as progressive enhancement; responsive srcset, blur/fallback, aspect ratio preservation and lazy-loading below the fold. Use static or approved local media during local build but metadata/database from MongoDB CMS. Avoid remote untrusted hotspots and accidental student privacy exposure. Never use generic stock people as real students.

Acceptance: all visible images load; broken media degrades gracefully; filters and lightbox tested by Playwright; no misleading captions; page stays responsive and optimized.

---
