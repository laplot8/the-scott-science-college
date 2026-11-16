# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 14 — SECURE ADMISSION TRACKING `/admissions/track`

Implement a standalone, professional, secure public status-tracking page. The reference generated at `/admissions/apply` must be non-enumerable. Require possession of an independent verified channel (signed email link, short-lived verification token/OTP delivered to applicant email; use Mailpit locally) before showing any status; do not rely on a simple sequential reference or public name/roll-number search. Rate-limit both initiation and verification endpoints, prevent user enumeration with generic wording, use expiration and attempt caps, and do not leak PII, internal notes or attachments.

Show an attractive application status timeline: Received, Under Review, Additional Information Requested, Approved/Declined, with exact statuses controlled by authorized admissions staff in website CMS. Only show applicant-safe details. Provide genuine loading/unknown/expired/verification-error/retry states and easy return to Admissions. For unconfigured production email channels, make local Mailpit work and document the production configuration blocker truthfully; NEVER fabricate a successful email/SMS dispatch.

SEO: noindex and no-cache for personalized tracking; no IDs or tokens in public sitemap or analytics. Protect against brute-force verification, token replay and status access by other applicants. Accessibility: labeled inputs and timer-free, screen-reader friendly status. Tests: authorized status lookup, wrong token, expired token, repeated attempts, unpublished/private fields excluded, CMS status updates reflected and browser navigation.

ACCEPTANCE: applicant can submit and securely track status in local environment, without exposing another applicant's record; no fake results or ERP interface.
