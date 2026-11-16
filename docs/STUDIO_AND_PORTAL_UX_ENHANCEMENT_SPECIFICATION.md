# THE SCOTT SCIENCE COLLEGE

## STUDIO & ERP PORTAL UX ENHANCEMENT & OPERATIONAL SPECIFICATION

### Architectural Blueprint for Locked Sidebars, Bulk Ingestion, Friendly Error Handling, Toast Alerts & First-Time Login

**Document ID:** `SPEC-2026-UX-OPS-01`  
**Date:** November 16, 2026  
**Status:** PROPOSED FOR OWNER REVIEW & APPROVAL  
**Target Systems:**

1. **Editorial Studio:** `apps/web` (`/studio`)
2. **Private College ERP Portal:** `apps/erp` (`/dashboard`, `/registry`, `/attendance`, etc.)

---

## EXECUTIVE SUMMARY & PURPOSE

Following the successful completion of production hardening, MFA verification, database query optimization, and release acceptance across both the Public Website and ERP Portal, this specification details the architectural blueprint and operational workflows for five key user experience enhancements requested by the college administration:

1. **Locked / Sticky Viewport Sidebars with Independent Right-Pane Scrolling:** Completely lock the left navigation sidebar to the viewport height on both Editorial Studio and ERP Portal, ensuring that when staff scroll through long forms, data tables, or dashboards on the right-hand side, the left sidebar remains fixed in place and never jumps, shifts, or scrolls out of view.
2. **Student & Staff Bulk Ingestion & Deployment Architecture:** Establish an intuitive, error-resilient bulk onboarding procedure via CSV/Excel upload with automated college roll-number / student ID generation (`STU-YYYY-XXXX`), email provisioning, section assignment, and dry-run preview before committing to the database.
3. **Human-Friendly Error Translation & Accessible Toast Notifications:** Eliminate all cryptic database exceptions, raw Mongoose errors, and technical code stacks across both applications. Map all validation failures to polite, instructional English messages accompanied by a modern, non-intrusive floating Toast notification system.
4. **Automated Welcome Email & First-Time Login Password Reset Flow:** Automatically dispatch an official welcome email containing the user's assigned ID and temporary password. Upon their first login, display a friendly welcoming prompt and banner with a one-click button leading directly to the password reset screen to establish their permanent credentials.
5. **Pre-Implementation Sign-Off:** Provide this complete English document as an actionable specification for owner review and approval prior to modifying source code.

---

## 1. LOCKED VIEWPORT SIDEBAR & INDEPENDENT RIGHT-PANE SCROLLING

### 1.1 Current Problem Analysis

In the current implementation:

- **Editorial Studio (`apps/web`):** The master container (`.studio-shell`) uses `min-height: 100vh;` and standard document flow. When a user scrolls down on pages with long tables (such as News lists, Media libraries, or Inquiries), the browser window itself scrolls. This causes the left sidebar to either display an awkward secondary scrollbar or shift off-screen when scrolling reaches the bottom of the canvas.
- **ERP Portal (`apps/erp`):** The `.workspace-layout` grid uses `margin: 24px 0 40px;` and standard document body scrolling. When navigating deep tables in Registry or Attendance, the whole viewport scrolls, moving the college header and sidebar out of view.

### 1.2 Target UX Behavior

The target layout provides a true desktop-class, SaaS application layout (similar to modern cloud dashboards):

- **Outer Viewport Lock:** The root `<html>` and `<body>` have `overflow: hidden; height: 100vh;`. There is zero page-level bouncing or window scrolling.
- **Left Navigation Sidebar:**
  - Permanently pinned to the left edge: `height: 100vh; flex-shrink: 0; position: sticky; top: 0;`.
  - Self-contained scrolling: If the menu items exceed the vertical screen height (e.g. on small laptops), the sidebar scrolls _internally_ with a slender, unobtrusive scrollbar (`scrollbar-width: thin;`).
  - The sidebar never moves or jumps when the user interacts with the right-hand panel.
- **Right Main Content Pane:**
  - Occupies all remaining horizontal space: `flex: 1; min-width: 0; height: 100vh; display: flex; flex-direction: column; overflow: hidden;`.
  - **Top Bar (Header / Breadcrumbs):** Pinned at the top of the right pane (`flex-shrink: 0;`).
  - **Content Canvas (Work Area):** `flex: 1; overflow-y: auto; overflow-x: hidden;`. All scrolling is isolated strictly within this canvas. When the user scrolls down 1,000 table rows, only the content area scrolls. The top bar and sidebar stay perfectly stationary.

```
+-------------------------------------------------------------------------------+
| SCREEN VIEWPORT (100vh x 100vw, overflow: hidden)                             |
+-------------------+-----------------------------------------------------------+
|                   | TOP HEADER / BREADCRUMBS / USER PILL (Sticky, flex-shrink:0)|
|                   +-----------------------------------------------------------+
|                   |                                                           |
| LEFT SIDEBAR      | RIGHT CONTENT CANVAS                                      |
|                   |                                                           |
| - Locked to Left  | - Independent Smooth Scroll (overflow-y: auto)            |
| - Fixed 100vh     | - Data Tables, Forms, Metrics, Workspaces                 |
| - Internal Scroll | - Scroll position never affects sidebar position          |
|   Only if needed  |                                                           |
|                   |                                                           |
|                   |                                                           |
|                   |                                                           |
+-------------------+-----------------------------------------------------------+
```

### 1.3 Technical Implementation Plan

#### A. Editorial Studio (`apps/web`)

1. **File:** `apps/web/src/app/studio.css`
   - Update `.studio-workspace` to:
     ```css
     .studio-workspace {
       height: 100vh;
       max-height: 100vh;
       overflow: hidden;
       background-color: var(--studio-bg);
       color: var(--studio-text);
       display: flex;
     }
     ```
   - Update `.studio-shell` to:
     ```css
     .studio-shell {
       display: flex;
       height: 100vh;
       max-height: 100vh;
       width: 100%;
       overflow: hidden;
       position: relative;
     }
     ```
   - Update `.studio-sidebar` to:
     ```css
     .studio-sidebar {
       width: var(--studio-sidebar-width);
       height: 100vh;
       max-height: 100vh;
       position: sticky;
       top: 0;
       flex-shrink: 0;
       display: flex;
       flex-direction: column;
       overflow: hidden;
       z-index: 50;
       border-right: 1px solid var(--studio-navy-dark);
     }
     .studio-sidebar-nav {
       flex: 1;
       overflow-y: auto;
       overflow-x: hidden;
       scrollbar-width: thin;
       scrollbar-color: rgba(255, 255, 255, 0.2) transparent;
     }
     ```
   - Update `.studio-main-wrapper` and `.studio-content-canvas`:
     ```css
     .studio-main-wrapper {
       flex: 1;
       height: 100vh;
       max-height: 100vh;
       min-width: 0;
       display: flex;
       flex-direction: column;
       overflow: hidden;
     }
     .studio-header {
       flex-shrink: 0;
       position: sticky;
       top: 0;
       z-index: 40;
     }
     .studio-content-canvas {
       flex: 1;
       overflow-y: auto;
       overflow-x: hidden;
       padding: 24px 32px 48px;
       scrollbar-width: thin;
       scrollbar-color: var(--studio-border) transparent;
     }
     ```

#### B. ERP Portal (`apps/erp`)

1. **File:** `apps/erp/src/app/globals.css`
   - Update `.workspace-layout`:
     ```css
     .workspace-layout {
       display: grid;
       grid-template-columns: 248px minmax(0, 1fr);
       height: 100vh;
       max-height: 100vh;
       overflow: hidden;
       margin: 0;
       gap: 0;
     }
     .workspace-sidebar {
       height: 100vh;
       max-height: 100vh;
       position: sticky;
       top: 0;
       overflow-y: auto;
       flex-shrink: 0;
       scrollbar-width: thin;
       border-radius: 0;
       border-right: 1px solid var(--border);
       border-top: none;
       border-bottom: none;
       border-left: none;
     }
     .workspace-content.panel {
       height: 100vh;
       max-height: 100vh;
       overflow-y: auto;
       overflow-x: hidden;
       border-radius: 0;
       border: none;
       display: flex;
       flex-direction: column;
       scrollbar-width: thin;
       padding: 24px 32px 48px;
     }
     ```

---

## 2. STUDENT & STAFF BULK INGESTION ARCHITECTURE

### 2.1 The Need for Streamlined Onboarding

Deploying hundreds of students and faculty manually one-by-one is tedious, error-prone, and unsustainable for college staff. The administration requires a high-speed, bulk CSV/Excel ingestion tool in the ERP Registry module with:

- Automatic roll number / student ID generation.
- Automated email format provisioning.
- High-entropy temporary password generation.
- Role and class section assignment.
- Pre-flight dry-run validation (previewing errors before anything touches the database).

### 2.2 Ingestion Data Contract (CSV Schema)

The portal will provide a downloadable sample template: `scott_student_onboarding_template.csv`.

| Column Header    | Required? | Accepted Values / Format                                | Example              | Purpose                      |
| ---------------- | --------- | ------------------------------------------------------- | -------------------- | ---------------------------- |
| `full_name`      | **Yes**   | 3-100 characters, alphabetic & spaces                   | Muhammad Ali Khan    | Student's legal full name    |
| `guardian_name`  | **Yes**   | 3-100 characters                                        | Tariq Mehmood Khan   | Father / Guardian name       |
| `gender`         | **Yes**   | `Male` \| `Female` \| `Other`                           | Male                 | Registry demographic record  |
| `date_of_birth`  | **Yes**   | `YYYY-MM-DD`                                            | 2008-04-15           | Verification & birth record  |
| `program`        | **Yes**   | `FSc Pre-Medical`, `FSc Pre-Engineering`, `ICS`, `ICom` | FSc Pre-Medical      | Academic program placement   |
| `grade`          | **Yes**   | `11th Grade`, `12th Grade`                              | 11th Grade           | Grade level                  |
| `section`        | **Yes**   | `Section A`, `Section B`, `Section C`                   | Section A            | Timetable section assignment |
| `shift`          | Optional  | `Morning` \| `Evening` (default: `Morning`)             | Morning              | Academic session timing      |
| `personal_email` | Optional  | Valid email address                                     | ali.khan@example.com | Initial contact / recovery   |
| `contact_phone`  | Optional  | `03XX-XXXXXXX` or international                         | 0300-1234567         | SMS / Emergency contact      |
| `address`        | Optional  | Street / City address                                   | Lahore, Pakistan     | Registry record              |

### 2.3 Automated Generation Logic

#### A. Custom Student Roll Number / ID Generation

Rather than requiring clerks to invent codes, the system automatically assigns an institutional identifier:

- **Format:** `STU-{YEAR}-{SEQUENCE:04d}` (e.g., `STU-2026-0001`, `STU-2026-0002`).
- **Department Tagging Variant (Optional):** `SCOTT-{PROGRAM_CODE}-{YEAR}-{SEQUENCE:03d}` (e.g., `SCOTT-MED-26-001`).
- **Concurrency & Atomic Guarantee:** Uses an atomic MongoDB `$inc` counter on a dedicated sequence collection (`SequenceCounters`). This guarantees zero duplicate roll numbers even during multi-user or bulk imports.

#### B. Institutional Username / Email Generation

- If the college issues student emails: `firstname.lastname.{sequence}@scott.edu.pk` (sanitized to lowercase alphanumeric).
- If the student provided a personal email: The system associates both their roll number as their primary login identifier and their personal email for notifications.

#### C. Secure Credential Provisioning

- Each student/user is generated a cryptographically random, human-readable temporary password (e.g. `Scott-2026-` + 4 random uppercase/digits, or 12-character high-entropy alphanumeric).
- Stored as a salted Argon2 / scrypt hash in `passwordHash`. The plain text is never stored in the database.
- Flag `mustChangePassword: true` is set on the account record.

### 2.4 Two-Stage Ingestion Workflow (Fail-Safe UI)

```
[ Step 1: Upload CSV File ]
           |
           v
[ Step 2: In-Memory Parse & Dry-Run Validation ]
           |
    +------+------+
    |             |
  Errors?       All Valid?
    |             |
    v             v
[ Show Error Grid ]     [ Show Preview Table (First 10 Rows) ]
- Row 4: Invalid DOB    - Total Valid Rows: 150
- Row 9: Missing Name   - Target Program: FSc Pre-Medical
- "Fix CSV & Re-upload" - Button: "Confirm & Ingest 150 Students"
                          |
                          v
               [ Step 3: Atomic Batch Write ]
               - Creates User Accounts
               - Creates Registry Records
               - Assigns Enrollment to Section
               - Generates Credentials CSV for Clerk
               - Triggers Background Welcome Emails
```

1. **Step 1: Upload & Format Validation:** The user drags and drops their CSV. The UI checks headers immediately.
2. **Step 2: Dry-Run Preview Table:**
   - A modal or canvas displays all parsed records.
   - Any invalid rows are highlighted in red with exact, plain English explanations (e.g., _"Row 7: Date of birth '15/04/2008' must be formatted as YYYY-MM-DD"_).
   - Valid rows display their projected Roll Number and Section.
3. **Step 3: Execution & Output Report:**
   - Once the administrator clicks **"Confirm & Ingest"**, the batch executes transactionally.
   - The UI provides an instant download: `scott_onboarding_credentials_batch_{date}.csv` containing the newly generated Roll Numbers, Usernames, and One-Time Temporary Passwords so the administration can hand them out or print enrollment slips.
   - The system queues the automated Welcome Emails.

---

## 3. HUMAN-FRIENDLY ERROR HANDLING & ACCESSIBLE TOAST NOTIFICATIONS

### 3.1 Problem Statement

When non-technical clerks, editors, or teachers encounter errors like:

- `MongoServerError: E11000 duplicate key error collection: scott.registryrecords index: code_1 dup key: { code: "DEMO-STU-1" }`
- `ZodError: [ { "code": "invalid_string", "validation": "regex", "path": [ "data", "start" ] } ]`
- `Failed to fetch at async r (http://localhost:3000/_next/...)`
  they feel intimidated, assume the system crashed, and don't know how to fix it.

### 3.2 Error Translation Matrix

Every backend error code and validation path is systematically intercepted by a client-side Error Adapter and translated into clear, polite, instructional English:

| Raw Technical Error / Code               | Friendly Display Message                                 | Actionable Guidance                                                                             |
| ---------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `E11000 duplicate key error` (email)     | _"This email address is already registered."_            | _"Please enter a different email or check if the user already has an account."_                 |
| `E11000 duplicate key error` (code/roll) | _"This ID or Roll Number already exists in the system."_ | _"The roll number has been automatically incremented. Please try saving again."_                |
| `ZodError: required` on field `title`    | _"Please enter a title."_                                | _"The title field cannot be left blank."_                                                       |
| `ZodError: invalid_string regex` on date | _"Please enter a valid date in YYYY-MM-DD format."_      | _"Click the calendar icon or type the date like 2026-11-16."_                                   |
| `INVALID_CREDENTIALS` (401)              | _"Incorrect email or password."_                         | _"Please check your credentials and try again. Passwords are case-sensitive."_                  |
| `MFA_REQUIRED` (403)                     | _"Two-factor authentication code required."_             | _"Please enter the 6-digit code from your authenticator app."_                                  |
| `MFA_INVALID`                            | _"Invalid authentication code."_                         | _"The code may have expired. Please check your authenticator app for the latest 6-digit code."_ |
| `RATE_LIMIT_EXCEEDED` (429)              | _"Too many attempts. Please slow down."_                 | _"For security, please wait a moment before trying again."_                                     |
| `ECONNREFUSED` / Network Error           | _"Unable to connect to the server."_                     | _"Please check your internet connection or try again in a few moments."_                        |
| `FILE_TOO_LARGE`                         | _"File size exceeds the limit."_                         | _"Please upload an image smaller than 10 MB or a document smaller than 25 MB."_                 |
| `FILE_INFECTED` / Antivirus Rejection    | _"File rejected for security reasons."_                  | _"The uploaded file did not pass the security safety scan. Please choose a clean file."_        |
| `UNAUTHORIZED_ACTION`                    | _"You do not have permission for this action."_          | _"Your assigned role does not permit editing this record. Please contact an administrator."_    |

### 3.3 Visual Field Highlighting

In addition to summary notices, form inputs will visually highlight missing or erroneous fields:

- The input border turns soft crimson: `border: 1.5px solid var(--destructive); background-color: #fdf2f2;`.
- A concise, polite label appears directly underneath the input:
  `⚠️ Please enter the student's legal name (at least 3 characters).`
- Focusing on the field automatically scrolls it into view and clears the red background.

### 3.4 Modern Toast Notification System

Both Studio and ERP will feature an accessible, lightweight, zero-dependency Toast notification system (rendered via React Context and Portals):

- **Position:** Floating in the top-right corner of the content canvas (or bottom-right on mobile), unobtrusive to active work.
- **Visual Design:**
  - **Success:** Soft green surface (`#f0fdf4`), emerald border, checkmark icon, dark text.
  - **Warning:** Soft amber surface (`#fffbeb`), amber border, alert-triangle icon.
  - **Error:** Soft rose surface (`#fef2f2`), crimson border, alert-circle icon.
  - **Info:** Soft slate surface (`#f8fafc`), navy border, info icon.
- **Interactive Features:**
  - Smooth slide-in and fade-out CSS transitions.
  - Auto-dismiss after 4.5 seconds for transient notices.
  - Persistent with manual `(×)` dismiss button for errors.
  - Optional action button inside the toast (e.g. `[Retry]`, `[Review Errors]`, `[Set Password]`).
  - Strict accessibility: Uses `role="status"` for info/success and `role="alert"` with `aria-live="assertive"` for errors so screen readers announce them properly.

---

## 4. AUTOMATED WELCOME EMAIL & FIRST-TIME LOGIN PASSWORD RESET FLOW

### 4.1 Welcome Email Design & Delivery

When any user (Student, Staff, Teacher, or Editor) is created:

1. **Dispatcher:** Triggered asynchronously via the application's email service (`nodemailer`).
2. **Local Development / Staging:** Delivered immediately to the local Mailpit sink (`http://127.0.0.1:8035` or configured port) with full HTML preview.
3. **Production:** Dispatched via the college's authenticated SMTP service.
4. **Email Content Architecture:**
   - **Header:** The Scott Science College crest and academic navy branding.
   - **Salutation:** Personalized greeting (e.g., _"Dear Muhammad Ali Khan,"_).
   - **Welcome Message:** _"Welcome to The Scott Science College digital portal. Your student account has been successfully provisioned."_
   - **Credential Information Box:**
     - **Portal Address:** Direct clickable link (`https://portal.scott.edu.pk` or local review URL).
     - **Username / Roll Number:** `STU-2026-0001` (or email address).
     - **Temporary Password:** `Scott-2026-X9K2`
   - **Security Notice:** _"For your protection, you will be prompted to change this temporary password immediately upon your first login. Do not share your temporary credentials with anyone."_
   - **Support Contact:** College IT desk email and helpline.

### 4.2 First-Time Login User Journey

```
+-------------------------------------------------------------------------------+
| 1. LOGIN SCREEN                                                               |
| User enters Roll Number / Email + Temporary Password                          |
+-------------------------------------------------------------------------------+
                                      |
                                      v
+-------------------------------------------------------------------------------+
| 2. BACKEND AUTHENTICATION                                                     |
| Validates credentials -> Detects `mustChangePassword === true`                |
| Issues authenticated session -> Redirects to Dashboard                        |
+-------------------------------------------------------------------------------+
                                      |
                                      v
+-------------------------------------------------------------------------------+
| 3. DASHBOARD LANDING                                                          |
| - Top Alert Banner:                                                           |
|   "👋 Welcome to Scott College! You are currently using a temporary password.  |
|    Please set a private, personal password. [Change Password Now]"            |
| - Interactive Welcome Toast with direct action button                         |
+-------------------------------------------------------------------------------+
                                      | (User clicks button)
                                      v
+-------------------------------------------------------------------------------+
| 4. PASSWORD UPDATE MODAL / PAGE (/account)                                    |
| - Current Temporary Password                                                  |
| - New Password (with live strength indicator: 8+ chars, letters + numbers)    |
| - Confirm New Password                                                        |
| - Button: [Update Password & Activate Account]                                |
+-------------------------------------------------------------------------------+
                                      | (User submits valid new password)
                                      v
+-------------------------------------------------------------------------------+
| 5. COMPLETION & ACTIVATION                                                    |
| - Backend updates `passwordHash`, sets `mustChangePassword = false`           |
| - Increments `credentialVersion`                                              |
| - Success Toast: "🎉 Password successfully updated! Your account is active."  |
| - Dismisses banner; user has full access to their features                    |
+-------------------------------------------------------------------------------+
```

### 4.3 Database & State Model Updates

#### A. ERP Portal (`apps/erp`)

- In `User` interface (`apps/erp/src/server/identity/types.ts`):
  ```typescript
  export interface User {
    // ... existing fields ...
    mustChangePassword?: boolean;
    lastPasswordChange?: Date;
  }
  ```
- In `sessionView` (`apps/erp/src/server/identity/auth.ts`):
  - Pass `mustChangePassword: Boolean(user.mustChangePassword)` to the client session payload.
- In `WorkspaceShell` (`apps/erp/src/components/workspace-shell.tsx`):
  - If `me.mustChangePassword` is `true`, render the `<FirstLoginPasswordBanner />` at the top of the content canvas.

#### B. Editorial Studio (`apps/web`)

- In `EditorialUser` schema (`apps/web/src/models/index.ts`):
  ```typescript
  mustChangePassword: { type: Boolean, default: false }
  ```
- In `currentEditor` session payload (`apps/web/src/lib/auth/session.ts`):
  - Include `mustChangePassword: Boolean(user.mustChangePassword)`.
- In `StudioShell` (`apps/web/src/components/studio/studio-shell.tsx`):
  - If `user.mustChangePassword` is `true`, render the alert banner leading to `/studio/account`.

---

## 5. PHASED IMPLEMENTATION & VERIFICATION ROADMAP

Upon owner approval of this specification, implementation will follow these clean, incremental, and fully verified steps:

### Phase 1: Viewport Layout & Locked Sidebar Implementation

1. Update `apps/web/src/app/studio.css` to lock `.studio-workspace` and `.studio-shell` to `height: 100vh; overflow: hidden;` with independent right-pane scrolling.
2. Update `apps/erp/src/app/globals.css` to lock `.workspace-layout` and `.workspace-sidebar` with independent content canvas scrolling.
3. Test responsiveness across Desktop (1920x1080), Laptop (1366x768), Tablet (768x1024), and Mobile (375x812).
4. Run browser E2E tests to confirm no navigation regressions.

### Phase 2: Accessible Toast Notification System & Error Translators

1. Implement zero-dependency `<ToastProvider />` and `useToast()` hooks in both `apps/web` and `apps/erp`.
2. Implement `formatUserFriendlyError()` utility that catches Zod, MongoDB, network, and HTTP errors and translates them into polite English.
3. Update key form surfaces (Editorial Studio news/media forms, ERP Registry, Attendance, Fees) to trigger toasts and display visual field highlights.

### Phase 3: Bulk Student Onboarding Engine & UI

1. Create CSV parsing and validation utility with downloadable template generator.
2. Implement atomic sequence generator for student IDs (`STU-YYYY-XXXX`).
3. Add the **"Bulk Ingest Students"** button and modal in the ERP Registry workspace.
4. Implement the two-stage dry-run preview and batch commit transactional service.
5. Provide the post-ingestion credentials CSV download for administrative staff.

### Phase 4: Welcome Email & First-Time Login Password Reset Flow

1. Add `mustChangePassword` flag to `User` and `EditorialUser` models.
2. Add welcome email HTML template to `apps/erp` and `apps/web` mail services.
3. Build `<FirstLoginPasswordBanner />` and connect it to the account password change form.
4. Verify complete flow: Account creation -> Welcome email receipt in Mailpit -> First-time login -> Banner display -> Password update -> Banner clearance.

### Phase 5: Complete Automated Verification & Documentation

1. Run all unit and integration tests across both apps (confirming all 802 tests pass).
2. Run production builds (`pnpm --filter @scott/web build` and `pnpm --filter @scott/erp build`).
3. Capture visual browser evidence and update all operational runbooks.

---

## 6. OWNER REVIEW & DECISION CHECKLIST

Please review the following design and architectural choices:

- [ ] **Sidebar Layout:** Do you approve locking the left sidebar permanently to the screen height with independent right-pane scrolling for both Studio and ERP?
- [ ] **Roll Number Format:** Is the default format `STU-2026-XXXX` (e.g. `STU-2026-0001`) approved, or would you prefer a program-specific prefix such as `SCOTT-MED-26-001`?
- [ ] **Bulk Onboarding Fields:** Is the proposed CSV template (Full Name, Father Name, Gender, DOB, Program, Grade, Section, Phone, Email) complete, or are additional college-specific fields required?
- [ ] **First-Time Password Policy:** Is a 4.5-second welcome toast plus a persistent top alert banner with a direct `[Change Password Now]` button the preferred user experience for first-time logins?

---

_This document is ready for owner review. Once approved, implementation will proceed systematically through Phases 1 to 5 with full automated verification._
