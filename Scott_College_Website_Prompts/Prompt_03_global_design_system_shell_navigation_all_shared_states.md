# The Scott Science College — Agent Task

Follow `README_READ_FIRST.md` and repo `AGENTS.md`. Do NOT proceed to the next prompt until approved.

## PROMPT 03 — GLOBAL DESIGN SYSTEM, SHELL, NAVIGATION & ALL SHARED STATES

Build the website's distinctive premium LIGHT visual design system from `AGENTS.md`. Study existing official branding; if unavailable create adaptable tokens and request final brand signoff rather than inventing a permanent logo. Implement responsive header with mobile drawer, optional discreet verified announcement bar, navigation dropdown for Academics, clearly marked admission CTA, correct active route indicator, global footer with verified address/phone/email, social links only if real, accessible skip link, breadcrumbs, persistent feedback access, and responsive containers/grids.

Create reusable semantic components: Button (primary/secondary/outline/text, sizes, disabled/loading), TextField, Textarea, Select, FileUpload, Checkbox, FormField, Accordion, Tabs, Dialog, AlertDialog, Toast/Sonner, Tooltip, Breadcrumbs, Pagination, Skeleton, EmptyState, ErrorState, RetryPanel, NewsCard, ProgramCard, PersonCard, GalleryCard, NoticeBanner, SectionHeading, FeatureCard, Badge, AccessibleLightbox, ImageWrapper, SectionContainer. Each needs documented variants, focus/error/hover/active/disabled states, and dark-on-light contrast (no mandatory dark theme).

Provide custom styles and functional pages or components for `not-found.tsx`, `error.tsx`, `global-error.tsx`, route-level `loading.tsx` where relevant, form submission pending/success/error, empty lists, timeouts, not-authorized for editors, offline failure where appropriate, and `robots`-excluded staff screens. Create a shared client-side notification/toast system, not a decorative dummy bell; a public site notice center may contain only published public notices. Reserve private user notifications for future portal. Design meaningful image fallbacks and visible retry actions. No infinite animations, inaccessible carousels or layout shift.

Document spacing scale, type sizes, breakpoints, elevation, motion durations, content widths, hover states and example usage in `docs/DESIGN_SYSTEM.md`. Prefer keyboard-friendly navigation and no mixed icon libraries.

ACCEPTANCE: Shared shell used by all pages; mobile menu opens/closes with keyboard and Escape, focus returns correctly; navigational links resolve; WCAG checks on representative components; 404 and error views demonstrably render; screenshots at multiple widths reviewed.

---
