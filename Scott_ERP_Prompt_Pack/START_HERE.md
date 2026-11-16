# Scott ERP — Professional Agent Prompt Pack

Contains **18 staged ERP development prompts (00–17)**, each with the shared engineering/security contract prepended, and the all-in-one Master Prompt Pack. These are development instructions **not implemented code**.

## Get started TODAY

1. Upload the three approved ERP PDFs and `Prompt_00_...md` to the AI coding agent that can inspect the actual GitHub repository.
2. Ask the agent to execute **only Prompt 00** first: inspect real repo, design boundaries, policy matrix and implementation backlog. Review conflicts or sensitive architecture decisions.
3. Execute **Prompt 01** (ERP local workspace/bootstrap), then **Prompt 02** (auth/RBAC), then all remaining numbered prompts sequentially.
4. Require a verified phase report for each phase (changed files, tests, CI, blocked policies and PR target) before advancing.
5. Use `integration/erp` and short-lived `feature/erp-*` branches. The separate UI/UX developer waits until Prompt 16 and branches from working `integration/erp`.

## Important rules

- The existing public website is not the ERP. Do not repurpose the public site's `/portal` informational page.
- No production deployment, public AI chatbot, real data imports, WhatsApp sends or destructive operations without explicit approval.
- Policies such as grading, salaries, fees and guardian consent are **approval-dependent**, not free assumptions.
- Staff self-service is a limited recommended role; parent/transport/library/biometric/online payments are outside approved baseline.
- No fabricated scores, statements that unexecuted tests passed, demo student records mistaken for real records or direct AI-to-MongoDB access.

## Suggested Git flow

`feature/erp-bootstrap` → PR to `integration/erp` → tested integration → controlled PR to `develop` → owner-approved PR to `main` (later).

Website UI/UX continues separately. ERP UI/UX: `feature/erp-uiux` branches from `integration/erp` **after working ERP core**; PR back to `integration/erp`.

## Contents

- `Scott_ERP_Master_Prompt_Pack.md` — full pack and domain reference.
- `Prompt_00_...md` through `Prompt_17_...md` — standalone prompts with shared contract included.
- `START_HERE.md` — this guide.
