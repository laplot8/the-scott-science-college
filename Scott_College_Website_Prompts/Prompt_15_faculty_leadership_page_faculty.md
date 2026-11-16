# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 15 — FACULTY & LEADERSHIP PAGE `/faculty`

Create a polished Faculty & Academic Leadership directory separate from the school ERP. Use live site's member images/names/qualifications as an initial **unverified import**. Old faculty page contains incomplete role/qualification values and inconsistent or potentially nonofficial email addresses; never publish unverified emails just to fill space. Verify names, current employment, subjects, designations, photo permission and qualifications with college management; hide incomplete confidential fields rather than displaying blank placeholders.

Sections: welcome, academic leadership where appropriate, filterable faculty profiles by verified department/discipline, faculty profile cards with official image/name/designation/specialty (only if confirmed), small note of educational approach and clear CTA to contact institution. Program-specific pages may link to relevant approved faculty profiles. Search optional but must actually work if shown. Provide explicit empty/error/loading states.

Data model and CMS CRUD must allow publish/unpublish and image approval, must not expose private contact fields in public API. Protect unpublished records. Add Person structured data only when data is verified and appropriate. Acceptance: current published profiles are correct, responsive and accessible; nonexistent or unpublished profiles never leak; no user-facing blank fields or fake email addresses.

---
