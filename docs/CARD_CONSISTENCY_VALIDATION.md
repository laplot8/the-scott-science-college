# Shared card and placeholder revision — 15 October 2026

The owner explicitly requested the original site's default avatar for missing profile photos, equal card dimensions, consistent padding/radius and fixed-size `object-fit: cover` photo frames. This supersedes the earlier compact text-only faculty layout and natural-aspect-ratio thumbnails recorded in `FACULTY_REVIEW_VALIDATION.md`.

## Implementation

- Added a shared `CardMedia` component for person, program, news and gallery cards. All ordinary card photo frames are280px high and100% wide; photographs use `object-fit: cover`. Profile crops default to top alignment, with reviewed focal positions for Hifza Dar, Tahreem Iftikhar, Rimsha Ashraf and Saba Ashraf Bhatti so the tall originals keep faces in the crop. Source bytes remain unchanged. Featured news retains its intentional larger420px desktop frame and uses280px on mobile.
- Missing people photos display the original source site's64×64 default avatar centered in the same280px frame, with a visible “Photo unavailable” label and an accessible “Default profile image” name. The small icon keeps its original size instead of becoming a blurred enlarged portrait.
- Missing program/news/gallery covers use the same frame with an appropriate existing Lucide icon and a clear label. No unrelated human avatar is used for a program or album.
- Faculty photo and avatar cards now share one grid and preserve alphabetical order within their team. Faculty and homepage people cards have a580px minimum height. Current profiles fit that height without clipped text; longer future editorial text may expand instead of being hidden.
- Public card grids stretch equal-width columns and use equal-height rows across each collection. Content padding is28px on desktop/tablet and24px below768px; card radius is8px. The same tokens apply to leadership, Home editorial cards, program cards, news cards, gallery thumbnails, feature cards, exploration tiles and vacancy cards.
- Gallery thumbnails now use a responsive three/two/one-column grid with aligned cards instead of masonry columns. Full-image lightbox viewing, keyboard escape and image retry behavior remain available. Logos and full-size article/lightbox images are outside the thumbnail crop rule.
- The existing local component review includes all four missing-media states and a real image-frame example. Examples are explicitly labeled and create no editorial database content.

## Avatar provenance and publication scope

The avatar was already retrieved from `https://scott.edu.pk/uploads/user.jpg` on15 October2026. Its decoded WebP bytes were copied unchanged to `apps/web/public/images/profile-placeholder.webp`. SHA-256: `7ff9660eb40ac52b76ff001ec7db4029af1c06c970b1142cbb8bc505194ea111`;64×64px;1,608bytes.

The owner's latest direct request authorizes this narrowly scoped interface use. [Interface asset register](../content/interface-assets.json) and the matching entry in [source manifest](../content/source-manifest.json) record it. The avatar is never represented as a genuine portrait, inserted into a person's `assetId`, or emitted as that person's structured-data image. The old private editorial media record and other held media approvals are unchanged. Ordinary content data is preserved.

## Checks

- `pnpm test` —17 files,55 tests passed. Regression assertions cover mixed portrait/default-avatar grids, shared missing-media states and reviewed face focal points.
- `pnpm typecheck` — passed.
- `pnpm --filter @scott/web exec playwright test --config playwright.card-consistency.config.ts --project chromium` — five cases passed at the implementation checkpoint.
- `pnpm --filter @scott/web exec playwright test --config playwright.card-consistency.config.ts` —15 distinct browser cases passed across Edge/Chromium, Firefox and WebKit. [Full layout results](evidence/card-consistency/cross-browser-layout-results.json).
- `pnpm --filter @scott/web exec playwright test --config playwright.card-consistency.config.ts --grep 'all 29'` — the three faculty cases passed again after the final focal-point adjustment. These repeat cases are not added to the distinct count. [Final portrait results](evidence/card-consistency/browser-results.json).
- `pnpm lint` — passed after the final source change.
- `pnpm build` — passed: optimized build, TypeScript and37 static page generations completed.
- `node scripts/check-standalone-image-runtime.mjs` — passed: native Windows image runtime resized200×100 PNG to32×16 WebP.
- `pnpm exec prettier --check` on the implementation/test/asset paths and this report — passed.
- `pnpm dev` — restarted the owner preview at port3000. Faculty, second faculty page, Academics, Gallery, health and static avatar all returned200. The HTTP avatar hash matches the recorded source-derived bytes. [Preview checks](evidence/card-consistency/preview-health.json).

There are126 PNGs:120 public-page/width captures, three default-state examples and three focused desktop faculty captures. Public-page accessibility checks reported no WCAG A/AA violations; no horizontal overflow, clipped card text, broken image loads or unequal card geometry was found in the tested collections.

[Screenshot dimensions and hashes](evidence/card-consistency/screenshot-index.json). The focused element captures may include a partially clipped fixed skip/feedback control at the capture boundary; the complete page captures retain the surrounding page and are the preferred visual review artifacts.

[Faculty with avatars and cover crops](evidence/card-consistency/chromium-page-2-1440.png) · [Mobile faculty](evidence/card-consistency/chromium-page-2-390.png) · [Home](evidence/card-consistency/chromium-home-1440.png) · [Gallery](evidence/card-consistency/chromium-gallery-1440.png) · [Default states](evidence/card-consistency/chromium-default-states.png).

Browser checks measure card width/height, padding, radius, photo frame dimensions, `object-fit`, loaded image bytes, content clipping and horizontal overflow. They retain all29 source-profile comparisons and existing search/filter/pagination checks. Home, About, Academics, Gallery and component examples cover the shared changes at360/390/768/1024/1440px. No invented public news or jobs are seeded merely to demonstrate a card.

## Exact changed files

1. `apps/web/src/components/ui/card-media.tsx`
2. `apps/web/src/components/ui/primitives.tsx`
3. `apps/web/src/components/sections/leadership-profile.tsx`
4. `apps/web/src/components/sections/program-card.tsx`
5. `apps/web/src/components/sections/news-story.tsx`
6. `apps/web/src/components/sections/gallery-grid.tsx`
7. `apps/web/src/components/sections/component-showcase.tsx`
8. `apps/web/src/app/globals.css`
9. `apps/web/public/images/profile-placeholder.webp`
10. `apps/web/tests/unit/faculty-presentation.test.tsx`
11. `apps/web/tests/faculty-review-e2e/faculty.spec.ts`
12. `apps/web/tests/faculty-review-e2e/cards.spec.ts`
13. `apps/web/playwright.card-consistency.config.ts`
14. `content/interface-assets.json`
15. `content/source-manifest.json`
16. `apps/web/src/lib/content/faculty-presentation.ts`

Documentation updates: this report, `docs/SOURCE_WEBSITE_IMPLEMENTATION_REPORT.md`, `docs/DECISIONS.md`, `MEMORY.md` and `MASTER_CHAT_HANDOFF.md`. New dated screenshots/results are under `docs/evidence/card-consistency`; earlier faculty/source migration evidence is preserved.

No dependency change, ordinary database mutation, intake activation, deployment or DNS operation is part of this revision. The retained local preview is the delivery target.
