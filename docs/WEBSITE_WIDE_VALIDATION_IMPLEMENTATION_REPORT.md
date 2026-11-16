# The Scott Science College — Website-Wide Form Validation & Required Field Indicators Report

**Date:** 13 November 2026  
**Status:** Completed & Verified  
**Application:** The Scott Science College (Public Website & Editorial Studio)  
**Primary Architect:** Senior Next.js Engineer, UI/UX Specialist & Application Security Engineer

---

## 1. Executive Summary

This engineering implementation delivers end-to-end form validation, mandatory required field indicators, accessible error handling, and draft vs. publish separation across the entire Scott Science College web application.

Every editable input, dropdown, textarea, file upload, and checkbox across both the public-facing website and the private Editorial Studio (`/studio`) now adheres to a unified validation standard. Genuine mandatory fields are clearly designated with a bold red asterisk (`*`) styled in `#dc2626`, accompanied by the accessible legend `"Fields marked * are required."`

### Key Outcomes:

1. **Red Asterisks (`*`, `#dc2626`):** Rendered with `.required-indicator`, `aria-hidden="true"`, and `user-select: none`.
2. **Explanatory Notes:** Styled `<RequiredNote />` prominently positioned above data entry fields.
3. **Accessibility (WCAG 2.1 AA):** Complete programmatic association using `aria-required="true"`, `aria-invalid="true"`, `aria-describedby` linking errors directly to input IDs, and `role="alert"`.
4. **Auto-Focus First Invalid Input:** Form submissions intercept validation failures, display user-friendly inline error alerts beneath the problematic inputs, and immediately focus the first invalid field.
5. **State Preservation & Anti-Double-Submit:** User-entered values are strictly preserved during validation or network errors. Submit buttons render loading spinners and disable interactions while requests are in flight.
6. **Studio Draft vs. Publish Workflow:** Content drafts allow partial progress (minimal required titles and slugs), while publishing strictly requires verified categories, bodies, approval sources, and administrator confirmation.
7. **100% Test Passing Rate:**
   - **Unit Tests:** 44 test files, 203 tests passed.
   - **Integration Tests:** 18 test files, 62 tests passed.
   - **E2E Browser Tests:** 5 viewports (1920x1080, 1280x800, 768x1024, 375x667, 320x568) passed.
   - **Typecheck & Lint:** 0 TypeScript errors, 0 ESLint warnings.
   - **Next.js Production Build:** 37/37 routes compiled successfully.

---

## 2. Complete Form & Field Audit

### 2.1 Public Website Forms

| Route / Component                                  | Form / Workflow                      | Required Fields (`*`)                                                                                                                                                                                                                                | Optional Fields                                                                                          | Error & Validation Behavior                                                                               |
| :------------------------------------------------- | :----------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------- |
| `/contact`<br>`inquiry-form.tsx`                   | General Contact & Admissions Inquiry | • Full Name (2–100 chars)<br>• Email (valid regex, max 254)<br>• Inquiry Category<br>• Message (10–3,000 chars)<br>• Privacy Consent                                                                                                                 | • Phone (Pakistan format if supplied)                                                                    | Inline errors under each field, auto-focuses first invalid, duplicate submit blocked.                     |
| `/report-a-problem`<br>`support-form.tsx`          | Confidential Issue Reporting         | • Category<br>• Short Subject (5–160 chars)<br>• Description (20–4,000 chars)<br>• Email (valid regex, max 254)<br>• Consent checkbox                                                                                                                | • Full Name (optional)<br>• Phone (optional)<br>• Screenshot attachment (optional, PNG/JPEG/WebP <= 3MB) | Inline errors, field text preserved upon error, auto-focus on first invalid input.                        |
| `/admissions/apply`<br>`admission-application.tsx` | 5-Step Online Admission Application  | **Step 0:** Name, Email, Phone<br>**Step 1:** Guardian Name, Relationship, Guardian Phone<br>**Step 2:** Program, Subject Combination<br>**Step 3:** Exam, Board, Year, Total Marks, Obtained Marks<br>**Step 4:** Privacy Consent, Guardian Consent | • None (all required for institutional review)                                                           | Step-by-step client & contract validation, inline errors, focus on invalid input, summary alert box.      |
| `/admissions/track`<br>`admission-tracker.tsx`     | Secure Application Status Tracking   | **Start:** Reference (SC-...), Email<br>**Verify:** 8-digit verification code                                                                                                                                                                        | • None                                                                                                   | Inline error messages on invalid reference/email/code, auto-focus on error, rate-limited requests.        |
| `/careers/[slug]`<br>`job-application-form.tsx`    | Confidential Employment Application  | • Full Name (2–100 chars)<br>• Email (valid regex)<br>• Phone (Pakistan format)<br>• Relevant Experience (20–3,000 chars)<br>• Resume (PDF/DOCX <= 3MB)<br>• Privacy Consent                                                                         | • Message (optional, max 2,000 chars)                                                                    | Client-side file & text validation, auto-focus on first error, inline error alerts, honey-pot spam guard. |

---

### 2.2 Editorial Studio Forms (`/studio`)

| Studio Route / Desk                                                  | Workflow                             | Required Fields (`*`)                                                                                                                                 | Optional Fields                                                                                                                             | Workflow Distinction                                                                                                              |
| :------------------------------------------------------------------- | :----------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------- |
| `/studio`<br>`login-form.tsx`                                        | Editorial Authentication             | • Email address<br>• Password                                                                                                                         | • None                                                                                                                                      | Inline client errors, autofocus on empty/invalid input, rate-limited server check.                                                |
| `/studio/account`<br>`account-password.tsx`                          | Account Credential Update            | • Current Password<br>• New Password (min 14 chars)                                                                                                   | • None                                                                                                                                      | Inline client errors, min-length check, invalidates all sessions upon change.                                                     |
| `/studio/news` / `/studio/news/new`<br>`news-editor.tsx`             | News & Announcements Editor          | • Article Title (3–160 chars)<br>• URL slug (pattern)<br>• News type<br>_(On publish: Body/Rich blocks, Source reference, Admin confirmation)_        | • Category<br>• Excerpt<br>• Cover image asset<br>• Image caption<br>• Author label<br>• Expiry date/time                                   | **Draft:** Allows partial saving.<br>**Publish:** Enforces content body, source reference, date, and admin accuracy confirmation. |
| `/studio/news`<br>`NewsCategoryCreator`                              | News Category Registration           | • Category name<br>• Category slug<br>• Approval reference<br>• Admin approval confirmation                                                           | • None                                                                                                                                      | All fields mandatory; requires institutional authorization reference.                                                             |
| `/studio/programs/new`<br>`program-editor.tsx`                       | Academic Program Editor              | • Program Title (3–160 chars)<br>• Program URL slug<br>_(On publish: Verified Category, Source reference, Admin confirmation)_                        | • Duration<br>• Accreditation<br>• Eligibility<br>• Affiliation<br>• Subjects<br>• Combinations<br>• Study goals<br>• SEO Title/Description | **Draft:** Minimal overview.<br>**Publish:** Requires category verification and administrator confirmation.                       |
| `/studio/directory/faculty`<br>`directory-editor.tsx`                | Faculty Profile Management           | • Verified Full Name<br>• URL slug<br>• Designation<br>• Department<br>_(On publish: Source reference, Admin confirmation)_                           | • Specialty<br>• Qualifications<br>• Biography<br>• Leadership section<br>• Portrait image<br>• Appointment year                            | **Draft:** Profile outline.<br>**Publish:** Requires management approval, consent confirmation, and current appointment.          |
| `/studio/directory/vacancies`<br>`directory-editor.tsx`              | Career Vacancy Management            | • Vacancy Title<br>• URL slug<br>• Campus Location<br>• Vacancy Summary<br>• Role Description<br>_(On publish: Source reference, Admin confirmation)_ | • Requirements<br>• Application guidance<br>• Closing date/time                                                                             | **Draft:** Basic job listing.<br>**Publish:** Enforces confirmed details, closing dates, and admin verification.                  |
| `/studio/gallery/new`<br>`gallery-editor.tsx`                        | Photo Album Editor                   | • Album Title (3–160 chars)<br>• Album URL slug<br>_(On publish: Category, Source reference, Admin confirmation)_                                     | • Album description<br>• Event date<br>• Publication date                                                                                   | **Draft:** Album draft.<br>**Publish:** Requires category and image permission confirmation.                                      |
| `/studio/gallery/[id]`<br>`PhotoCreator`                             | Photograph Upload & Cataloging       | • Photograph Title<br>• Sort Order<br>• Descriptive Alt Text (min 5 chars)<br>• Photograph Caption (min 3 chars)<br>• Photograph Asset Selection      | • Source reference                                                                                                                          | Alt text and caption are mandatory to ensure strict accessibility and editorial truth.                                            |
| `/studio/faqs` / `/studio/notices`<br>`website-desk.tsx`             | FAQ & Campus Announcement Management | • Title / Question (min 5 chars)<br>• Slug / Key<br>• Answer / Announcement Body (min 10 chars)<br>_(On publish: Admin confirmation)_                 | • Category<br>• Helpful links<br>• Sort order<br>• Expiry instant<br>• Source reference                                                     | Inline editing, required asterisks on content, draft vs published state tracking.                                                 |
| `/studio/legal/privacy`<br>`/studio/legal/terms`<br>`legal-desk.tsx` | Institutional Policy Editor          | • Section Heading (each section)<br>• Section Body (each section)<br>_(On publish: Admin confirmation)_                                               | • Revised date                                                                                                                              | Enforces that every section in the document has both a title and descriptive text.                                                |
| `/studio/support`<br>`support-desk.tsx`                              | Ticket Investigation Desk            | • Ticket Status                                                                                                                                       | • Assigned Reviewer<br>• Internal Staff Note<br>• Public Visitor Reply                                                                      | Status selection required; private audit notes isolated from public replies.                                                      |
| `/studio/inquiries`<br>`inquiry-desk.tsx`                            | Inquiry Review Desk                  | • Review Status                                                                                                                                       | • Internal Staff Note                                                                                                                       | Status selection required; audit history logged per action.                                                                       |
| `/studio/admissions`<br>`admission-review.tsx`                       | Application Status Review Desk       | • Application Reference<br>• Applicant-visible Status                                                                                                 | • Internal Audit Note                                                                                                                       | Enforces valid reference lookup before editing applicant-visible statuses.                                                        |

---

### 2.3 Independent ERP Form Audit (Isolated Reference)

In accordance with architectural isolation rules, the separate Scott ERP project (`apps/erp` on `127.0.0.2:3443`) was audited independently without modifying its database or shared runtime:

1. **ERP Sign-In (`apps/erp/src/app/sign-in/page.tsx` & `identity-forms.tsx`):**
   - Inputs: Username/Identifier, Password, and TOTP Multi-Factor Authentication Code.
   - Enforces synthetic role identity, brute-force lockout, and opaque session generation.
2. **ERP Student Registry & Enrollment:**
   - Inputs: Student ID, Roll Number, Academic Program, Term, Enrollment Date.
   - Enforces unique identification numbers and immutable enrollment occurrence tracking.
3. **ERP Attendance & Daily Tracking:**
   - Inputs: Session Date, Period, Course Section, Present/Absent/Leave selection.
   - Enforces date consistency and immutable attendance occurrences.
4. **ERP Fee Ledgers & Payroll Accounting:**
   - Inputs: Voucher Number, Transaction Date, Exact Monetary Amount, Approver.
   - Enforces precise double-entry bookkeeping, cash-chronology guards, and independent dual-control approvals.

---

## 3. Architecture & Implementation Details

### 3.1 Shared Form Components (`primitives.tsx`)

1. **`RequiredIndicator` Component:**

   ```tsx
   export function RequiredIndicator() {
     return (
       <span className="required-indicator" aria-hidden="true">
         *
       </span>
     );
   }
   ```

   Renders a bright red asterisk (`#dc2626`) directly adjacent to field labels. Marked `aria-hidden="true"` so screen readers are not burdened with hearing "asterisk" pronounced repeatedly, as `aria-required="true"` handles announcement semantics.

2. **`RequiredNote` Component:**

   ```tsx
   export function RequiredNote() {
     return (
       <p className="required-note">
         Fields marked <RequiredIndicator /> are required.
       </p>
     );
   }
   ```

   Placed at the top of fieldsets to clarify mandatory expectations before the user starts filling inputs.

3. **Enhanced `FormField` Wrapper:**
   - Accepts `required?: boolean`.
   - Automatically inspects its children (`TextField`, `Select`, `Textarea`) to detect `required={true}`.
   - Automatically appends `<RequiredIndicator />` to `<label htmlFor={id}>`.
   - Clones input children to ensure `aria-required="true"` and `required` attributes are propagated to the DOM.
   - Associates hints and errors with `aria-describedby={`${id}-hint ${id}-error`}` and tags errors with `role="alert"`.

### 3.2 Visual Styling & Invalid Focus States (`globals.css`)

```css
/* Mandatory Required Field Indicator */
.required-indicator {
  color: #dc2626;
  font-weight: 700;
  margin-left: 0.25rem;
  user-select: none;
}

/* Explanatory Required Note */
.required-note {
  font-size: 0.82rem;
  color: var(--muted);
  margin-bottom: 0.85rem;
  font-style: italic;
}

/* Invalid Focus States */
input[aria-invalid='true']:focus,
textarea[aria-invalid='true']:focus,
select[aria-invalid='true']:focus {
  border-color: #dc2626 !important;
  box-shadow: 0 0 0 1px #dc2626 !important;
  outline: none;
}
```

---

## 4. Verification & Testing Evidence

### 4.1 Unit Test Suite (`vitest run tests/unit`)

- **Total Test Files:** 44 passed
- **Total Tests:** 203 passed
- **Execution Time:** ~42s
- **Verified Areas:**
  - `form-field.test.tsx`: Explicit `required`, auto-detection of child `required`, omission on optional fields, standalone `RequiredIndicator`, and `RequiredNote` rendering.
  - `campus-carousel.test.tsx`, `reactive-collection.test.tsx`, `site-navigation.test.tsx`, `footer-studio-exclusion.test.tsx`, and all core domain contracts.

### 4.2 Integration Test Suite (`vitest run tests/integration`)

- **Total Test Files:** 18 passed
- **Total Tests:** 62 passed
- **Execution Time:** ~24s
- **Verified Workflows:** Real MongoDB (port 27018) and Mailpit (port 1025) transactions for admissions, contact inquiries, support tickets, career applications, studio drafts, and publication gates.

### 4.3 Playwright E2E Browser Test Suite (`playwright.form-validation.config.ts`)

- **Total Tests:** 5 passed
- **Execution Time:** 12.4s
- **Coverage Details:**
  1. `Contact form`: Required asterisks, `<RequiredNote />`, submission prevention on blank form, auto-focus on `#name`, inline error rendering, email regex enforcement, and state preservation.
  2. `Report a Problem form`: Required asterisks, inline validation for subject/message/email/consent, auto-focus on `#ticket-subject`, and state retention.
  3. `Admission tracker`: Reference and email validation, 8-digit OTP formatting, auto-focus on `#tracking-reference`.
  4. `Studio sign-in form`: Email and password asterisks, blank submission rejection, inline error messages, auto-focus on `#login-email`.
  5. `Responsive viewports`: Verified across 5 viewports (1920x1080 Desktop, 1280x800 Laptop, 768x1024 Tablet, 375x667 Mobile, 320x568 Small Mobile) with 0 horizontal page overflow.

### 4.4 Production Compilation (`pnpm build`)

- **Turbopack Build:** 37/37 routes compiled successfully.
- **TypeScript:** `next typegen && tsc --noEmit` exited with 0 errors.
- **ESLint:** `eslint . --max-warnings 0` exited with 0 warnings and 0 errors.

---

## 5. Summary of Files Changed

| File Path                                                    | Description of Changes                                                                                                                                             |
| :----------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/components/ui/primitives.tsx`                  | Added `RequiredIndicator`, `RequiredNote`, and enhanced `FormField` with automatic asterisk injection, `aria-required`, and `aria-describedby` error associations. |
| `apps/web/src/app/globals.css`                               | Added styling for `.required-indicator`, `.required-note`, and enhanced focus ring styling for `[aria-invalid='true']`.                                            |
| `apps/web/src/components/sections/inquiry-form.tsx`          | Added inline error messages, `<RequiredNote />`, `<RequiredIndicator />`, and auto-focus for invalid inputs on submission.                                         |
| `apps/web/src/components/sections/support-form.tsx`          | Added client-side validation, inline errors for Subject/Message/Email/Consent, `<RequiredNote />`, and auto-focus on first invalid input.                          |
| `apps/web/src/components/sections/admission-application.tsx` | Added `required` propagation to `input()` helper, updated Select and Checkbox controls with `RequiredIndicator`, and auto-focus on step validation failure.        |
| `apps/web/src/components/sections/admission-tracker.tsx`     | Added field-level validation state, inline errors for Reference/Email/Code, `<RequiredNote />`, and focus on invalid input.                                        |
| `apps/web/src/components/sections/job-application-form.tsx`  | Added client-side validation for Name/Email/Phone/Summary/File/Consent, inline errors, `<RequiredNote />`, and auto-focus on first error.                          |
| `apps/web/src/components/sections/login-form.tsx`            | Replaced raw HTML inputs with `FormField`, added inline validation for Email and Password, `<RequiredNote />`, and auto-focus.                                     |
| `apps/web/src/components/sections/account-password.tsx`      | Added inline validation for Current and New passwords, `FormField required`, and auto-focus.                                                                       |
| `apps/web/src/components/sections/news-editor.tsx`           | Added `required` to Title, Slug, and Type FormFields, `<RequiredNote />`, and publish verification confirmation indicators.                                        |
| `apps/web/src/components/sections/program-editor.tsx`        | Added `required` to Title and Slug FormFields, `<RequiredNote />`, and publish verification confirmation indicators.                                               |
| `apps/web/src/components/sections/directory-editor.tsx`      | Added `required` to `text()` helper, updated Title, Slug, Designation, Department, Location, Summary, and Description fields.                                      |
| `apps/web/src/components/sections/gallery-editor.tsx`        | Added `required` to Album Title/Slug and Photo Title/Sort/Alt/Caption, `<RequiredNote />`, and confirmation indicators.                                            |
| `apps/web/src/components/sections/website-desk.tsx`          | Added `required` to Title, Slug, and Answer FormFields, `<RequiredNote />`, and publish confirmation indicators.                                                   |
| `apps/web/src/components/sections/legal-desk.tsx`            | Added `required` to Section Title and Body FormFields, `<RequiredNote />`, and publish confirmation indicators.                                                    |
| `apps/web/src/components/sections/support-desk.tsx`          | Added `required` to Ticket Status FormField and `<RequiredNote />`.                                                                                                |
| `apps/web/src/components/sections/inquiry-desk.tsx`          | Added `required` to Review Status FormField and `<RequiredNote />`.                                                                                                |
| `apps/web/src/components/sections/admission-review.tsx`      | Added `required` to Reference and Status FormFields and `<RequiredNote />`.                                                                                        |
| `apps/web/tests/unit/form-field.test.tsx`                    | Added unit tests for explicit required, optional omission, auto-detection, `RequiredIndicator`, and `RequiredNote`.                                                |
| `apps/web/playwright.form-validation.config.ts`              | Configured Playwright E2E runner for the form-validation suite.                                                                                                    |
| `apps/web/tests/ux-e2e/form-validation.spec.ts`              | Built 5 end-to-end browser tests verifying required indicators, inline errors, focus management, state preservation, and responsive viewports.                     |
