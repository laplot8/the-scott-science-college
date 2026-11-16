# THE SCOTT SCIENCE COLLEGE — PREMIUM PUBLIC WEBSITE REBUILD

## Agent-ready, sequential prompts | Version 1.0 | October 2026

**Usage:** Give Prompt 00 to your coding agent first and ask it to save it as `PROJECT_BRIEF.md` plus `AGENTS.md` in the repository. Then run Prompts 01–25 **one at a time** in the order listed. Each stage must retain the full previous context, modify the existing repo (never start another app), run its acceptance checks, and report actual test output. Approve each stage before continuing. These are implementation prompts, not claims that the website is already built.

**Project scope:** New public-facing site for The Scott Science College, Pakistan. **NO student/teacher/clerk/principal ERP portal, attendance, salary, fee ledgers, private examination data, or AI agent in this project.** Website-only secured editorial tools for updating news, gallery, public programs, notices and handling website inquiries are in scope. Local development first; infrastructure suitable for CI/CD and a later deployment.

**Historical site to inspect:** `https://www.scott.edu.pk/` (canonical domain to be confirmed with domain owner) and existing page paths including `/index/aboutus`, `/index/courses`, `/index/faculties`, `/index/gallery`, `/index/contactus`, `/index/admission`, `/index/career`, `/index/result`. The old site currently displays admission info, founders, some faculty information, academic programs, photographs, a gallery, contact details and several placeholder-looking content areas. Everything must be re-verified; do not repeat unverified claims. Source: original website itself.

**Suggested information architecture:** Primary navigation: Home `/`, About `/about`, Academics `/academics`, Admissions `/admissions`, News `/news`, Gallery `/gallery`, Contact `/contact`. Additional: `/academics/[slug]`, `/news/[slug]`, `/faculty`, `/careers`, `/careers/[slug]` if listings exist, `/admissions/apply`, `/admissions/track`, `/report-a-problem`, `/faq`, `/privacy`, `/terms`. System: `not-found`, `error`, `loading`, user-friendly 500, sitemap, robots, OG imagery, maintenance state as appropriate. Secured internal _website CMS_ (not college ERP): `/studio` or equivalent with admin/editor authorization and noindex.

---

Execute prompts from 00 to 25, stopping after each for approval. Full consolidated source is included.
