# Scott design system — current redesign, 16 October 2026

17 October2026 public UX refinement: section spacing now uses `clamp(36px,4.5vw,64px)`; Home top padding24–44px and internal breadcrumb spacing12–16px provide compact editorial rhythm. Card padding20–28px, existing control tokens, single navigation indicators and safe-area floating controls retain the theme. Body is a viewport-height flex column with a growing main; no feedback shortcut follows the footer. Native GET forms progressively enhance to300ms debounced server-rendered search and no-scroll client filters. A manual approved-media Home carousel has keyboard/swipe/44px selectors, inert inactive slides and priority/current-neighbor loading. Reduced-motion and once-only entrances remain; photographic entrances retain full opacity. Current actual validation: [UX report](UX_REFINEMENT_VALIDATION.md). Older numeric spacing and interaction descriptions below are historical.

Current Master Prompt03 maintenance: see [validation](MASTER_PROMPT_03_VALIDATION.md), [exact files](MASTER_PROMPT_03_FILES.md) and [screenshots](evidence/master-03/SCREENSHOTS.md). Same app/data/gates. Live consent-checked image resizing, targeted shell/home queries, accessible recovery/confirmation/editor changes and enlarged-text navigation are verified. Functional/build/CI policy pass locally; final performance comparison is inconclusive because independent empty-page CPU calibration deteriorated. Stable-host performance, real assistive technology, hosted CI/Docker and deployment/institutional gates remain outstanding. Review4500 and owner3000 are retained; no live launch is authorized.

Master Prompt02 refinements: `site.css` imports foundation then refinements into one ordered stylesheet. Existing colors/type/media remain. Custom confirmation dialogs use native modal semantics, cancel-first focus and shared focus wrapping. Toast status labels, warning/pending variants,44px dismissal, bounded mobile stacking and paused lifetimes complement persistent inline feedback. Contact validation summaries link to fields; transactional actions wait for hydration, while safe GET searches use `nativeSubmit`. Header container-rem queries adapt navigation to text enlargement. Current functional/visual evidence: `ENGINEERING_02_VALIDATION.md`.

The authorized visual transformation preserves warm ivory, deep ink, restrained blue, Georgia/Cambria display headings and Segoe UI interface text. Original approved branding and college photography remain in use. This is the same public website and secured editorial studio; factual, media, consent, intake, legal and access gates are unchanged.

## Current implementation

`globals.css` retains feature foundations; `refinements.css` is the shared refinement layer imported after it. Color aliases, fluid type, spacing, gutters, control/panel radius, card padding, shadows, focus, sticky offsets, durations, easing and layer values are centralized. No font service or animation dependency was added. Main shell:1280px maximum,20px mobile/32px tablet/fluid desktop gutters. Section rhythm:56–104px. Display headings balance their lines; body copy maintains readable measures.

Header geometry stays72px mobile/76px tablet/88px desktop as its background/shadow changes on scroll. CSS anchor offsets account for the sticky header. Desktop active state includes Faculty under Academics. Native mobile dialog supplies inert background, focus wrapping/return, Escape, dismissal on navigation and desktop resize; `aria-expanded` follows actual state and open dialogs lock page scrolling.

Explicit modal Tab progression includes links consistently under Safari keyboard settings. Desktop pointer dismissal avoids closing an inner link before its click completes. A native disclosure fallback supports mobile navigation without JavaScript. Gallery open controls are siblings of retryable image wrappers; thumbnail fallbacks contain no nested interactive element. Focus rings retain contrast on dark admissions/caption surfaces.

The homepage uses a photographic split hero with caption, numbered exploration links, editorial introduction, approved laboratory/benefits composition, image-free program cards, genuine album/profile previews, honest news state, dark ink admissions invitation, FAQ and contact sections. Public cards keep shared280px photograph frames and approved portrait focal points. Reduced profile minimum heights remove unnecessary blank space while equal collection rows remain. Program cards preserve the owner's concise catalogue/inquiry workflow; legacy approved detail URLs still redirect.

`PageIntro` coordinates FAQ and support headings; existing specialized heroes share common type/spacing. Reading pages, search/filter toolbars, native accordions, form controls, notices, status/history, empty/retry states, article captions/share controls and footer follow the same system. Gallery images open directly; thumbnail buttons complement existing arrows/swipe/Escape and contained full-image viewing. Studio adds capability-aware desk navigation, compact metrics, grouped tool cards and working surfaces. Authorization remains in existing pages/APIs.

## Motion and loading

`SiteMotion` progressively enhances lower public sections/cards with one-time IntersectionObserver entrances using native Web Animations:560ms,18px upward movement,55ms bounded stagger, common ease-out. Above-fold content never waits for entrance motion. Content remains visible by default in SSR/CSS; cleanup cancels active animations, reduced-motion changes cancel them immediately, and studio entrances are omitted. Buttons, links, cards, image crops, accordions, notifications and native modals use160/240ms interaction tokens. No loop, parallax, layout animation or animation library.

No-JavaScript browser acceptance exposed the former public route-level Suspense skeleton remaining indefinitely. Those two loading boundaries were removed so the initial public document includes its content. Shared skeleton primitives and editorial loading remain; header links provide native Next pending feedback without shifting layout. Back-to-top respects reduced motion and returns keyboard focus to main. Print hides sticky/floating controls and the legal TOC.

Actual route/state evidence, limitations and commands are in `REDESIGN_VALIDATION.md`; before/after captures are under `evidence/redesign/`.

## Historical foundation — Prompts 03 and 04

The user requested a revision of the initial theme and delegated color and typography choices. The revised direction combines warm ivory surfaces, deep ink headings and restrained blue, with serif display headings and clear sans-serif body/UI text. Tokens remain adaptable to later official branding. The institution name is typeset as text; it is not a replacement official logo. No gold accent is used while official brand approval is pending. Campus photography and the legacy logo have not been imported. The Home illustration is an explicitly abstract, code-native scientific graphic.

## Tokens and composition

All public styles live in `apps/web/src/app/globals.css`. Color, radius, shadow and motion custom properties provide one source of truth; spacing and type rules are centralized there rather than duplicated in pages.

| Token         | Value                   | Use                                  |
| ------------- | ----------------------- | ------------------------------------ |
| `--navy`      | `#15364a`               | Headings and primary text            |
| `--blue`      | `#176b9d`               | Actions, focus, selected items       |
| `--muted`     | `#50616b`               | Secondary text                       |
| `--paper`     | `#faf8f3`               | Home hero                            |
| `--surface`   | `#f3f3ed`               | Quiet sections, footer               |
| `--pale-blue` | `#eaf2f5`               | Campus/admissions accents            |
| `--border`    | `#d3dcdc`               | Noninteractive dividers              |
| `--error`     | `#a22032`               | Validation and failure text          |
| `--radius`    | `8px`                   | Content panels; controls use 4px     |
| `--shadow`    | `0 16px 48px #15364a12` | Dropdowns, dialogs and notifications |
| `--motion`    | `160ms`                 | Short color/border transitions       |

Spacing scale: 4, 8, 12, 16, 20, 24, 28, 32, 40, 48, 56, 64, 72, 80 and 96px. Desktop sections use 96px, tablet 72px, mobile 56px. Shell maximum is 1240px, with 48px gutters normally, 32px at widths below 1150px and 20px below 768px. Narrow reading/forms use a maximum 760px. Text paragraphs cap at 65 characters.

`--font-body` is system Segoe UI with Arial/sans-serif fallback. `--font-display` is Georgia, Cambria, Times New Roman/serif for H1/H2 and the text brand. This pairing avoids remote font dependencies and keeps controls/body copy in a strong sans-serif. Display headings use weight 500 and -.035em tracking; H3/UI headings use weight 600. H1 scales from 2.6rem to 5rem; Home hero from 3.2rem to 4.8rem on desktop and 2.8–4rem on mobile. H2 is 2–3.1rem; H3 1.45rem; body 1rem; eyebrows .74rem. Text is dark on light surfaces. Responsive boundaries: 767/768, 1023/1024 and 1150/1151px. Primary validation widths are 360, 390, 768, 1024 and 1440px.

There are no looping animations, rotating slides, animated counters or entrance effects. Reduced-motion preference removes transitions. Skeletons are static. Images reserve their aspect ratio. Retry uses a new direct same-origin request to avoid a stale optimizer response and its restricted query-string configuration; normal image loads remain optimized.

## Components and states

Components are centralized in `components/ui`, with shared layout in `components/layout`. Button follows the existing shadcn-style CVA and Radix Slot composition. Native dialog, details, select and checkbox semantics supply browser behavior without additional primitive packages. Explicit Tab wrapping supplements native modal inertness. Tabs use the ARIA pattern with roving focus. This is a deliberate native-semantic implementation, not a claim that the full shadcn component registry was installed.

| Component                   | Variants / behavior                                                                                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button                      | primary/default, secondary, outline, text; sm/md/lg; disabled and loading; `asChild` links receive ARIA disabled and prevent navigation when blocked                            |
| TextField, Textarea, Select | native controls; invalid border, disabled opacity/cursor, shared focus outline                                                                                                  |
| FileUpload                  | native local selection control; no upload submission until media phase; server upload endpoint remains unavailable                                                              |
| Checkbox                    | native keyboard operation; invalid/disabled attributes supported                                                                                                                |
| FormField                   | label, optional hint/error; caller connects IDs with `aria-describedby` and `aria-invalid`                                                                                      |
| Accordion                   | native details/summary; open state rotates the chevron; Enter/Space keyboard operation                                                                                          |
| Tabs                        | selected underline and ARIA state; Arrow Left/Right, Home and End move selection/focus                                                                                          |
| Dialog, AlertDialog         | labelled native modal, backdrop, close action, Escape, focus wrap/return; alert variant uses alertdialog semantics                                                              |
| ToastProvider / useToast    | info, success, error; status or alert semantics; dismissible, bounded to three visible messages; auto-dismiss after 8 seconds; persistent form reference remains below the form |
| Tooltip                     | hover/focus context; Escape dismissal; no essential information exclusively inside a tooltip                                                                                    |
| Breadcrumbs                 | labelled navigation, Home link and current page marker                                                                                                                          |
| Pagination                  | real href destinations, previous/next relations, current page text; caller supplies bounded page values                                                                         |
| Skeleton                    | static reserved block and accessible loading label                                                                                                                              |
| EmptyState                  | title, explanation and optional real action; never fabricated collection entries                                                                                                |
| ErrorState / RetryPanel     | visible error explanation and real page reload action; also handles content-service timeout/unavailability                                                                      |
| NewsCard, ProgramCard       | approved title/excerpt/date and real detail destination; optional approved image                                                                                                |
| PersonCard                  | approved public introduction, optional position/photo; no personal contact details; destination is People at Scott                                                              |
| GalleryCard                 | approved album title/story/image; real album destination                                                                                                                        |
| NoticeBanner                | only current published public notices in the shell; session dismissal and focus return to the brand link; storage failure degrades to page-local dismissal                      |
| SectionHeading              | eyebrow, H2, description and optional real section link                                                                                                                         |
| FeatureCard                 | approved factual feature; no speculative labs, scholarships or qualifications                                                                                                   |
| Badge                       | neutral, blue, success, error; conveys text as well as color                                                                                                                    |
| AccessibleLightbox          | labelled modal and a contained image; Escape and close actions                                                                                                                  |
| ImageWrapper                | dimensions, responsive sizes, priority option, descriptive alt, static failure explanation, explicit retry                                                                      |
| SectionContainer            | centralized section spacing and shell width; surface and pale-blue treatments                                                                                                   |

Every interactive element has a visible 3px blue focus outline with 4px offset. Buttons and primary navigation have 44–56px target heights. Button hover darkens the blue, outlines gain a pale-blue surface, text links gain underlines, content cards strengthen their border. Active navigation uses color plus an underline; disabled controls cannot activate. Validation uses red text and `aria-invalid`, not color alone.

## Shell and recovery

All public routes and editorial studio use the same header, footer and feedback access. Below 1024px, a native modal drawer replaces desktop navigation. It wraps Tab, closes with Escape/close/link selection, and restores trigger focus. Academics is a native disclosure with Programs and Faculty destinations; Escape closes it and returns focus to its summary. Footer business contact and social URLs are read only from approved `publicContact` settings. When none exist, a real inquiry link replaces guessed contact details.

`not-found.tsx` provides a 404 view and working Home/Contact actions. Public single-segment routes are explicit so unknown paths receive a real 404 rather than being caught by a streamed catch-all. Next's documented streamed `notFound()` behavior can still return HTTP 200 for a missing dynamic detail after streaming begins; it adds noindex. `error.tsx` calls the current Next 16.4 `retry()` callback. `global-error.tsx` supplies its own html/body and retry action. Route loading uses static skeletons. Offline detection explains reconnection, and form requests have a bounded timeout with preserved input/idempotency key. Anonymous editorial access has the real sign-in view; APIs enforce authorization and staff pages remain noindex.

`/design-system` is a development-only, noindex interactive review page. Production returns 404 for it. Example notices and controls are clearly labelled component demonstrations. They are not seeded as institutional content. The intentional error action exercises the actual Next error boundary only in development.

## Usage

```tsx
<Button asChild variant="outline"><Link href="/admissions">Admissions</Link></Button>
<FormField id="name" label="Name" error={errors.name?.message}>
  <TextField id="name" {...register('name')}
    aria-invalid={!!errors.name} aria-describedby="name-error" />
</FormField>
<SectionContainer className="surface">
  <SectionHeading eyebrow="Academics" title="Find your direction."
    href="/academics" linkLabel="All programs" />
</SectionContainer>
```

## Approval and content contracts

`publicContact`: `{address?, phone?, email?, socials:[{label,url}]}`. `homeContent`: `{introduction?, features:[{title,description}]}`. `organization`: `{name:"The Scott Science College",url:"https://…"}`. A setting must have `needsVerification:false` and a dated approval; Zod validates its public value. Institutional structured data stays absent until organization approval. Root metadata remains noindex until later production/domain work.

News/notices exclude future publication and expired notices. Programs, albums and introductions must pass the editorial publication filter. Introductions additionally require `consentApproved:true` and explicit `homeIntroduction:true`. Images require rights approval, approving editor, applicable consent, a safe local filename, meaningful alt and valid dimensions. Unapproved facts, legacy personal contacts and images never become public through these components. “Why Scott” and founder/director sections stay withheld until their actual records are approved; the layout is ready to render them in the required order.

The user delegated the revised visual direction to the agent. Official logo, authorized campus photography and institutional factual approval remain review items in `NEEDS_COLLEGE_CONFIRMATION.md`. Automated axe checks are useful evidence, not a complete WCAG certification. See `PHASE_03_04_VALIDATION.md` for actual checks and visual review.
