# Portal status page — 18 October 2026

The owner requested replacing the blue header Admissions button with Portal and a page explaining that the portal is still in progress. The existing app now has a server-rendered `/portal` status page, shared typography/buttons/breadcrumbs, unique metadata and a noindex directive. Mobile and no-JavaScript navigation include Portal. Existing Admissions pages remain accessible through their existing links. The page provides working Return home and Contact Scott links.

Changed files:

- `apps/web/src/components/layout/header.tsx`
- `apps/web/src/app/(site)/portal/page.tsx`
- `MEMORY.md`
- `docs/DECISIONS.md`
- `docs/PORTAL_STATUS_VALIDATION.md`

Actual validation:

- `pnpm typecheck`: passed on rerun after the development server finished starting. The first run overlapped startup and failed on generated `.next/dev/types` files disappearing; no application type error remained.
- `pnpm --filter @scott/web exec eslint src/components/layout/header.tsx "src/app/(site)/portal/page.tsx" --max-warnings 0`: passed.
- From `apps/web`, `node .local/verify-portal.mjs`: passed. This local acceptance helper checks desktop CTA navigation, mobile drawer navigation/closure, the status heading, one H1, metadata/canonical/noindex, absence of a login form, Home/Contact links, and no overflow at 360/390/768/1024/1440 pixels. Automated axe WCAG A/AA checks found zero violations; this is not a full manual accessibility certification.
- An initial browser check read the old title before Next streamed the new page metadata. The final helper waits for the Portal title before checking metadata and passes.
- `GET /api/health`: 200 after restarting the retained local MongoDB and Mailpit services. The local owner preview is running at port3000.

Visually inspected screenshots:

- [Desktop1440](evidence/portal/portal-1440.png)
- [Mobile390](evidence/portal/portal-390.png)

No production build, review4500 restart, deployment, database reset, intake activation or portal authentication implementation occurred. No blockers remain for this requested local presentation change. Next step: owner review of `/portal`.
