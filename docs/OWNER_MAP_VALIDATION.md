# Owner-supplied campus map — 17 October 2026

The owner supplied a Google Maps iframe and requested its placement in the map area. The same app now renders that exact embed on `/contact`, with an accessible title, lazy loading, fullscreen support, the supplied referrer policy and responsive 4:3 dimensions. The existing external address/directions link remains available. The previous claim that no third-party map loads was removed. CSP permits the narrow frame source `https://www.google.com/maps/embed`; other resource directives remain unchanged.

Changed files:

- `apps/web/src/app/(site)/contact/page.tsx`
- `apps/web/src/app/refinements.css`
- `apps/web/next.config.ts`
- `apps/web/tests/ux-e2e/refinement.spec.ts`
- `apps/web/tests/contact-programs-e2e/contact-programs.spec.ts`
- `MEMORY.md`
- `docs/DECISIONS.md`
- `docs/OWNER_MAP_VALIDATION.md`

Validation against the running owner preview at `http://127.0.0.1:3000`:

- `pnpm typecheck`: passed.
- `pnpm --filter @scott/web exec eslint "src/app/(site)/contact/page.tsx" next.config.ts tests/ux-e2e/refinement.spec.ts tests/contact-programs-e2e/contact-programs.spec.ts --max-warnings 0`: passed.
- With `SCOTT_REDESIGN_ORIGIN=http://127.0.0.1:3000` and `SCOTT_UX_REPORT=owner-map`, `pnpm --filter @scott/web exec playwright test --config playwright.ux.config.ts --project chromium --grep "owner-supplied campus map"`: 1 passed. Checks cover CSP, iframe attributes, retained address link and no horizontal overflow at 360/390/768/1024/1440 pixels. Result: `docs/evidence/ux-refinement/owner-map.json`.
- Prettier check on all changed source, test and memory/decision files: passed.
- Additional live Edge/Playwright inspection observed Google embed, initialization scripts and satellite map tiles return HTTP 200. Screenshots below show the real Google frame. Two exploratory checks waiting for the college name as a DOM text node timed out; the label is rendered on the map, so that text selector was unsuitable. The final inspection waited for network settling and captured the visible satellite map/pin.

Screenshots:

- [Desktop](evidence/owner-map/contact-1440.png)
- [Mobile](evidence/owner-map/contact-390.png)

No database writes, dependency changes, build, production review restart or deployment occurred. The running development preview reflects this change. Google controls map content and loading; other institutional, intake, privacy-policy approval and launch gates remain unchanged. Next step: owner review of the Contact map.
