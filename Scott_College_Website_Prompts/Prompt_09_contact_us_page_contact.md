# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 09 — CONTACT US PAGE `/contact`

Build a premium, genuinely working contact page. Derive school phone, email and location from verified site settings; old site lists `+92 (55) 6798418`, `scottsc.grw@gmail.com` and Saib Road near Rural Health Center, Wahndo/Whandoo, Tehsil Kamoke, Gujranwala—confirm exact spelling, map coordinates and current validity before publishing. Show click-to-call `tel:`, valid `mailto:`, clearly labeled Google Maps directions and office hours only if supplied by college (do not invent). Make embedded map privacy/performance-conscious (static preview or click-to-load map).

Functional Contact form fields: name, email, optional phone, subject/category, message, privacy acknowledgment, accessible optional anti-spam/honeypot. Validate with Zod client and server, throttle abuse, block injection, provide submission pending, success with reference ID and failure with retry, do not lose message on transient failure. Persist inquiries to MongoDB with timestamps/status, send acknowledgment to sender and notification to configured college inbox via SMTP; verify both in Mailpit locally. Avoid duplicate submissions on repeated clicks. Provide small FAQ/help and a separate 'Report a Problem' link.

API: POST contact route with consistent error responses, secret-free logs and test coverage for valid/invalid/rate-limited/SMTP-down conditions (persist-first and queued/retry policy documented). Set up content and image SEO. Acceptance: a real local form submission appears in MongoDB and Mailpit, statuses work, no fake 'Sent' without persistence, mobile/keyboard accessibility passes.

---
