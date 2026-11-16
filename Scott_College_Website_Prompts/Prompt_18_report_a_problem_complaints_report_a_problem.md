# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 18 — REPORT A PROBLEM / COMPLAINTS `/report-a-problem`

Implement the previously requested 'Report a Problem' feature for ALL public website visitors and, later, future signed-in users. The current phase covers anonymous/public visitors and optionally authenticated website editors only; it must not imply an existing student or staff portal. Ensure this is a real ticketing workflow rather than a decorative form. Categories: Website Bug, Admission Inquiry, Incorrect Website Information, Accessibility Issue, Website Media/Content, Other. Keep sensitive student/employee complaints routed to a restricted confidential process or safe contact instructions, NOT in publicly visible tickets.

Fields: category, short subject, detailed description, name (optional where appropriate), email/phone for response, optional screenshot with safe image-only upload, privacy acknowledgment. Enforce limits, file type/signature/size checks, sanitization, anti-spam and rate limiting. Generate unpredictable ticket reference, store status (`received`, `in_progress`, `awaiting_information`, `resolved`, `closed`) and create event history with timestamp (and editor attribution). Send locally testable acknowledgment and update notifications through SMTP. Provide secure ticket follow-up via signed emailed link/verified token instead of public enumerable ID. Feedback about resolution is optional and must be implemented if displayed.

In studio, authorized staff can assign/change ticket status, leave INTERNAL notes distinct from public replies, and log updates. All responses and state transitions must be auditable; don't expose other users' tickets, raw upload URLs or private notes. Use shared Alert/Toast/ErrorState components. Acceptance: create ticket; email captured in Mailpit; staff update ticket; user sees updated status via secure flow; authorization and failure-path tests pass.

---
