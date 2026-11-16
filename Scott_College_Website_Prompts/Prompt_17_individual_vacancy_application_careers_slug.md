# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 17 — INDIVIDUAL VACANCY & APPLICATION `/careers/[slug]`

Create a polished, SEO-friendly job detail page for each active, approved vacancy. Sections: role/title, location, department/type, publication and verified deadline, realistic responsibilities, eligibility and qualifications, application steps and a secure relevant Apply form. Only show approved institutional facts. JobPosting JSON-LD only when role is genuinely open and fields meet schema requirements; eliminate closed-job schema and noindex or archive as appropriate. Unknown/closed slug must show correct 404 or archived message, not a fake job.

Application form: name, validated email/phone, relevant experience/qualification summary, optional message, resume upload (PDF/DOCX, file signature and size checked), explicit consent. Store privately in MongoDB/private storage; do not expose resume as a public static URL. Use appropriate upload malware scanning strategy and documented production requirement. Persist submission and send acknowledgement via SMTP/Mailpit locally, with idempotency, anti-spam, rate-limiting, loading/success/error/retry and confidential HR-only CMS access. Do not accidentally email the CV attachment to an untrusted address or put sensitive data into logs.

Dynamic page metadata, breadcrumbs and direct deep-link support, responsive layout, accessible form and properly governed closing deadline. Tests: valid active listing, unknown/closed listing, data persistence, rejected invalid files, email local delivery, authorization and input validation.

ACCEPTANCE: detail and application work from browser to DB to Mailpit; private documents stay private; no dead CTAs.
