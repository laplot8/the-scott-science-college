# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 01 — LIVE WEBSITE RECONNAISSANCE, CONTENT & ASSET AUDIT

Read `AGENTS.md`. Open and investigate `https://www.scott.edu.pk/` and its available public internal pages (including old `/index/...` routes). Capture a structured inventory: URL, label, page purpose, section order, page links, forms/fields, source copy, available images (actual URL + dimensions if obtainable), logos, original contact details, navigation, accessibility observations, misleading/duplicate content, SEO tags, responsive behavior and content requiring confirmation. Follow internal links, but do not submit real applications, contact messages or tests to the live site. Do not attempt to access non-public content.

Create `docs/OLD_SITE_AUDIT.md`, `docs/CONTENT_MATRIX.md`, `docs/ASSET_REGISTER.md`, `docs/REDIRECTS.md`. Inspect at least Home, About, Courses/Programs, Faculty, Gallery, Contact, Admission, Career, Results. Identify content gaps and legacy mistakes: repeated program listings, placeholder-like gallery labels (`Supports`, `supports1`, `asd`), incomplete faculty biographies, apparently unrelated 2019 result table and founding-year inconsistency. Check canonical-domain choice (`www` versus apex) and old navigation targets. Where a page or resource is inaccessible, explicitly say 'not verified'; do not invent analysis.

Download eligible authorized public-site images to `apps/web/public/media/legacy/` using descriptive and deterministic filenames after verifying usage permission. Preserve raw copies, optionally create optimized derivatives, avoid duplicate assets via hashes. Keep an attribution/source/permission manifest. Treat faculty and student photos as consent-sensitive. If direct download is impossible, record a pending asset request; don't fabricate 'real campus' imagery. Use retrieved content as reference and professionally rewrite grammar but do not change factual meaning without review.

Deliver an improved sitemap and URL mapping. Mark old result lookup out of scope: show a clearly worded 'Student results available through official channels; online portal coming later' only if approved—no fabricated marks, no sensitive student data. Make explicit list `docs/NEEDS_COLLEGE_CONFIRMATION.md` for all unverified facts, images and approvals.

ACCEPTANCE: All accessible pages reviewed; asset inventory exists; no unsupported claims presented as verified; proposed sitemap and redirect map are complete; a clear blockers list exists.

---
