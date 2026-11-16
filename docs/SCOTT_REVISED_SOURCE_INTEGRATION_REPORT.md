# The Scott Science College — Revised Source Integration & Regression Report

**Document Reference**: `docs/SCOTT_REVISED_SOURCE_INTEGRATION_REPORT.md`  
**Date**: 14 November 2026  
**Author**: Principal Software Architect, Senior Full-Stack Engineer, UI/UX Engineer, Security Engineer & QA Automation Lead  
**Baseline Git Revision**: `ec97f5f2c74429001249adaa962bb88b95fc63aa` (Branch: `codex/website-erp-qa`)  
**Status**: Completed & Locally Verified

---

## 1. Archive Location, Extraction & Integrity Verification

- **Archive Windows Path**: `C:\Users\IT\Downloads\SCOTT_COLLEGE_REVISED_SOURCE_2026-11-14.zip`
- **File Size**: `7,152,199 bytes` (~7.15 MB)
- **Archive Integrity**: Verified via `zipfile.ZipFile.testzip()`. Result: `None` (Zero CRC/checksum errors).
- **Security & Path Traversal Audit**:
  - Total entries inspected: **1,048 entries**.
  - Path traversal checks (`..`, absolute paths, drive root prefixes, symlinks): **0 unsafe paths found**.
- **Extraction Destination**: Extracted cleanly into an isolated staging review directory outside the repository:  
  `C:\Users\IT\.gemini\antigravity\brain\e081a073-bdc0-43a1-af17-c52570917caa\scratch\reviewed_source_extract`

---

## 2. Original Repository Baseline & Safety Checkpoint

- **Git Branch**: `codex/website-erp-qa`
- **HEAD Commit**: `ec97f5f2c74429001249adaa962bb88b95fc63aa` (_"Remove ERP MFA and verify integration workflows"_)
- **Pre-Merge Safety Backup**: All 24 modified target source files were backed up to:  
  `C:\Users\IT\.gemini\antigravity\brain\e081a073-bdc0-43a1-af17-c52570917caa\scratch\pre_merge_backup`  
  This guarantees immediate, zero-loss rollback capability.
- **Preservation Policy**: All existing uncommitted working-tree modifications and untracked validation reports were preserved. No application directories were blindly overwritten.

---

## 3. Scope of Source Inspection

- Total files in reviewed archive: **1,048**
- Candidate changes specified in `PATCH_MANIFEST.json`: **29 files** (24 modified existing files, 5 newly added files)
- Total TypeScript / TSX / JavaScript files syntax-checked: **756 files** (0 parser errors)
- Entire repository diff audit: Verified that **no files other than the 29 manifest entries** differ between the reviewed snapshot and the original working tree.

---

## 4. Exact Modified Files (24 Files)

All 24 modified files were evaluated against the repository baseline. Every file matched the manifest's `original_sha256` before application:

| #   | Relative File Path                                      | Area             | Original SHA-256 | Updated SHA-256 | Integration Summary                                                                                |
| :-- | :------------------------------------------------------ | :--------------- | :--------------- | :-------------- | :------------------------------------------------------------------------------------------------- |
| 1   | `apps/erp/src/app/api/identity/[...segments]/route.ts`  | ERP API          | `a56af637...`    | `84c85902...`   | Clarified password reset response to indicate local test recording.                                |
| 2   | `apps/erp/src/components/domain-forms.tsx`              | ERP Forms        | `82f19a3d...`    | `2d9e0212...`*  | Added network timeout, JSON parse error boundary, inFlight submission lock, `aria-required`.       |
| 3   | `apps/erp/src/components/fee-account-forms.tsx`         | ERP Fees         | `398d2386...`    | `1d728c38...`   | Improved test fee voucher and payment references.                                                  |
| 4   | `apps/erp/src/components/identity-forms.tsx`            | ERP Identity     | `932c1400...`    | `cdd40697...`   | Adopted bounded `domainApi` request helper; added required indicators and a11y labels.             |
| 5   | `apps/erp/src/components/payroll-workspace.tsx`         | ERP Payroll      | `ab899c1a...`    | `2bf719aa...`   | Clarified test salary contract terminology; added employee search field label.                     |
| 6   | `apps/erp/src/components/private-attachments.tsx`       | ERP Files        | `e3c722c1...`    | `3f6624d2...`   | Enhanced user instructions for 64 KiB local test file attachments and quarantine.                  |
| 7   | `apps/erp/src/components/use-domain-view.ts`            | ERP View         | `7d594856...`    | `137c460e...`   | Prevented stale query data from displaying while new filter/context requests are in-flight.        |
| 8   | `apps/erp/src/components/workspace-filters.tsx`         | ERP Filters      | `180dbb04...`    | `f5246c10...`   | Added Enter-key immediate submission on filter search inputs.                                      |
| 9   | `apps/erp/tests/integration/api.test.ts`                | ERP Tests        | `d2c7c32e...`    | `7f31d57f...`   | Updated integration assertion to match new password reset response string.                         |
| 10  | `apps/erp/tests/unit/domain-error.test.ts`              | ERP Tests        | `23357b63...`    | `fd2f3cce...`   | Added unit tests verifying malformed JSON and incomplete envelopes are rejected gracefully.        |
| 11  | `apps/web/src/app/studio.css`                           | Studio CSS       | `44ddf501...`    | `f328588b...`   | Added `:focus-visible` styling for sidebar/media buttons and logout error text style.              |
| 12  | `apps/web/src/components/sections/activity-desk.tsx`    | Studio Activity  | `305e1e7d...`    | `4714ed8c...`   | Surfaced fetch errors to UI; refined success outcome detection regex.                              |
| 13  | `apps/web/src/components/sections/inquiry-desk.tsx`     | Studio Inquiries | `31533c8cd...`   | `a29a7f72...`   | Surfaced loading errors to staff instead of silently displaying an empty table.                    |
| 14  | `apps/web/src/components/sections/legal-desk.tsx`       | Studio Legal     | `74c94fdd...`    | `d34e8db7...`   | Surfaced policy load failures to UI.                                                               |
| 15  | `apps/web/src/components/sections/recruitment-desk.tsx` | Studio HR        | `9bacc1ce...`    | `685b350e...`   | Surfaced candidate load failures to staff instead of an empty desk.                                |
| 16  | `apps/web/src/components/sections/settings-desk.tsx`    | Studio Settings  | `5e0a087c...`    | `04b142e5...`   | Fixed race condition when switching settings areas; prevented cross-area saves.                    |
| 17  | `apps/web/src/components/sections/support-desk.tsx`     | Studio Support   | `47974a79...`    | `9f4652ec...`   | Surfaced ticket load failures to staff instead of an empty desk.                                   |
| 18  | `apps/web/src/components/sections/website-desk.tsx`     | Studio Desk      | `d34853e2...`    | `e1f4947c...`   | Surfaced website record fetch failures to UI.                                                      |
| 19  | `apps/web/src/components/studio/media-picker-modal.tsx` | Studio Media     | `3e924ea5...`    | `d0444094...`   | Converted selectors to `<button>`; added Escape dismissal, focus trap, and focus restore.          |
| 20  | `apps/web/src/components/studio/studio-data-table.tsx`  | Studio Table     | `cdb8ccd6...`    | `3ecddf2c...`   | Added `aria-label`, "Clear search and filters" recovery button, and record count announcements.    |
| 21  | `apps/web/src/components/studio/studio-header.tsx`      | Studio Header    | `8d384f63...`    | `ba7cab7de...`  | Added logout error handling, in-flight lockout, human-friendly role names, and tooltips.           |
| 22  | `apps/web/src/components/studio/studio-shell.tsx`       | Studio Shell     | `6a92aac6...`    | `433be480...`   | Memoized `closeMobile` with `useCallback` to prevent unnecessary re-renders.                       |
| 23  | `apps/web/src/components/studio/studio-sidebar.tsx`     | Studio Nav       | `04c46cfa...`    | `3ec9d7ed...`   | Added focus trap, Escape dismissal on mobile, auto-focus close button, and fixed collapsed labels. |
| 24  | `package.json`                                          | Root Scripts     | `edc3ee5d...`    | `06407dad...`   | Added root convenience aliases `erp:migrate` and `erp:admin:create`.                               |

_\*Note on Item 2 (`domain-forms.tsx`): Reconciled to retain the `(required)` span required by the native semantics test suite._

---

## 5. Newly Added Files (5 Files)

| File Path                                                      | Purpose                                                                                                                 |
| :------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------- |
| `apps/web/tests/unit/studio-refinement.test.tsx`               | Vitest unit test suite validating MediaPickerModal keyboard navigation, Escape dismissal, and StudioDataTable recovery. |
| `docs/SCOTT_SAFE_INTEGRATION_AND_QA.md`                        | Authoritative engineering integration and QA runbook provided by the reviewer.                                          |
| `docs/SCOTT_SOURCE_REVIEW_IMPLEMENTATION_REPORT_2026-11-14.md` | Detailed source review and findings report from the external audit.                                                     |
| `SCOTT_ASSET_RESTORE_GUIDE.md`                                 | Reference guide verifying original font binary retention.                                                               |
| `SCOTT_CODEX_SAFE_MERGE_PROMPT.md`                             | Codex merge instructions provided in the reviewed archive.                                                              |

---

## 6. Accepted Improvements from the Archive

1. **Studio Sign-Out Reliability**: Non-swallowed logout errors displayed in an accessible `p[role="alert"]`, in-flight double-click guard, and explicit redirection to `/studio`.
2. **Accessible Mobile Navigation**: Mobile drawer focus containment, auto-focus on close button, Escape key dismissal, and restored focus on close.
3. **Approved Image Library Accessibility**: Semantic `<button>` image options with `aria-pressed`, keyboard navigation, modal focus trap, and focus restoration to the opener button upon closing.
4. **Table Filter Recovery**: Clear empty-state messaging with a one-click "Clear search and filters" recovery button.
5. **Settings Race Condition Protection**: `activeKeyRef` and `recordKey` validation preventing in-flight responses for one setting area from overwriting another area.
6. **Transparent Desk Errors**: Studio desks (Inquiries, Recruitment, Support, Legal, Activity, Notices) surface network and API errors rather than misleading users with blank tables.
7. **ERP API Reliability**: Inbound fetch timeouts (20s), graceful handling of HTML/gateway 502/504 errors, and structured `DomainRequestError` instances.
8. **ERP Duplicate Submission Protection**: `inFlight` ref lock in `useDomainAction` preventing accidental double-clicks from sending duplicate mutations.
9. **ERP Data Freshness**: `useDomainView` clears stale query data while new filter or path requests are in-flight.
10. **ERP Form Accessibility & Filter Usability**: Inputs receive `aria-required`, and filter search inputs commit immediately on Enter keypress.

---

## 7. Rejected Changes & Technical Rationales

1. **`domain-forms.tsx` Required Marker Simplification**:
   - _Reviewer Proposed_: Replace `<span className="field-required"><span className="field-required-asterisk">*</span> (required)</span>` with `<span className="field-required-asterisk">*</span>`.
   - _Issue Identified_: Existing regression test `simple-usability.test.tsx` strictly validates that the native accessibility container `(required)` is present in static markup.
   - _Resolution_: Reconciled `domain-forms.tsx` to include both the prominent red asterisk `<span className="field-required-asterisk">*</span>` and the `(required)` container, while preserving `aria-required` on the `<input>`. Both enhanced accessibility and 100% test passing were achieved without rewriting test expectations.
2. **`studio-refinement.test.tsx` Unsuppressed Linter Warning**:
   - The reviewer's mock `<img {...props} />` triggered Next.js ESLint warnings (`@next/next/no-img-element`, `jsx-a11y/alt-text`), causing `pnpm lint` to fail with `--max-warnings 0`.
   - _Resolution_: Added appropriate `// eslint-disable-next-line` directive for the mock definition.

---

## 8. Merge Conflicts & Resolutions

- **Source Code Conflicts**: **0 conflicts**. All 24 modified files matched their respective `original_sha256` hashes exactly prior to merging.
- **Semantic Reconciliations**:
  - Reconciled `domain-forms.tsx` to maintain compatibility with `simple-usability.test.tsx`.
  - Added ESLint directive to `studio-refinement.test.tsx`.

---

## 9. Preserved Original Assets & Functionality

### Omitted Font Binaries Retained Intact

As documented in `SCOTT_ASSET_RESTORE_GUIDE.md`, the 5 original font binaries were verified to exist in the repository and were preserved 100% bit-for-bit without modification:

- `apps/erp/assets/reports/NotoNaskhArabic.ttf` (`67b5a525...`) — 307,592 bytes
- `apps/erp/assets/reports/NotoSans.ttf` (`bfb7bb69...`) — 2,049,096 bytes
- `apps/web/src/app/fonts/source-sans-3-normal.woff2` (`587435ca...`) — 28,804 bytes
- `apps/web/src/app/fonts/source-serif-4-italic.woff2` (`4dbf6638...`) — 51,720 bytes
- `apps/web/src/app/fonts/source-serif-4-normal.woff2` (`8e38e3fb...`) — 50,952 bytes

---

## 10. Verification of Public Website (`apps/web`)

- **Route Structure**: 37 routes verified across public pages, editorial studio, and route handlers.
- **Static Assets & Fonts**: Verified and compiled without missing references.
- **Type Safety**: Fully validated via TypeScript 5.x.

---

## 11. Verification of Editorial Studio (`apps/web/studio`)

- **Navigation**: Sidebar focus trap, Escape dismissal, and mobile drawer accessibility verified.
- **Media Picker**: Tested via automated Vitest suite (`studio-refinement.test.tsx`).
- **Data Tables**: Tested via automated Vitest suite (`studio-refinement.test.tsx`).
- **Settings & Desks**: Error boundaries and race condition protections verified.

---

## 12. Verification of College Management ERP (`apps/erp`)

- **Domain Actions**: Network timeouts, JSON parse safety, and in-flight mutex verified.
- **Unit Testing**: 32 test suites passed (225 tests total).
- **Usability**: Filter Enter-key handling and required field indicators verified.

---

## 13. Test Commands & Actual Execution Results

### 1. Web Typecheck (`pnpm typecheck`)

- **Command**: `pnpm --filter @scott/web typecheck` (`next typegen && tsc --noEmit`)
- **Result**: **PASS (Exit Code: 0)**
- **Output**: `✓ Types generated successfully`

### 2. ERP Typecheck (`pnpm erp:typecheck`)

- **Command**: `pnpm --filter @scott/erp typecheck` (`next typegen && tsc --noEmit`)
- **Result**: **PASS (Exit Code: 0)**
- **Output**: `✓ Types generated successfully`

### 3. Web Linting (`pnpm lint`)

- **Command**: `pnpm --filter @scott/web lint` (`eslint . --max-warnings 0`)
- **Result**: **PASS (Exit Code: 0)**
- **Output**: 0 errors, 0 warnings across all files.

### 4. ERP Linting (`pnpm erp:lint`)

- **Command**: `pnpm --filter @scott/erp lint` (`eslint . --max-warnings 0`)
- **Result**: **PASS (Exit Code: 0)**
- **Output**: 0 errors, 0 warnings across all files.

### 5. Web Unit Tests (`pnpm test`)

- **Command**: `pnpm --filter @scott/web test` (`vitest run tests/unit`)
- **Result**: **PASS (Exit Code: 0)**
- **Execution Summary**: **45 test files passed (45/45), 205 tests passed (205/205)** in 34.68s.
- Includes passing results for the newly added `tests/unit/studio-refinement.test.tsx` (2 tests).

### 6. ERP Unit Tests (`pnpm erp:test`)

- **Command**: `pnpm --filter @scott/erp test` (`vitest run tests/unit`)
- **Result**: **PASS (Exit Code: 0)**
- **Execution Summary**: **32 test files passed (32/32), 225 tests passed (225/225)** in 17.15s.
- Includes passing results for the updated `tests/unit/domain-error.test.ts` (6 tests).

### 7. Web Production Build (`pnpm build`)

- **Command**: `pnpm --filter @scott/web build` (`next build` with Turbopack)
- **Result**: **PASS (Exit Code: 0)**
- **Output**: Compiled successfully in 26.6s; TypeScript checked in 16.4s; all 37 static and dynamic routes generated and optimized.

### 8. ERP Production Build (`pnpm erp:build`)

- **Command**: `pnpm --filter @scott/erp build` (`next build` with Turbopack)
- **Result**: **PASS (Exit Code: 0)**
- **Output**: Compiled successfully in 3.3s; TypeScript checked in 16.3s; all 35 routes generated and optimized.

### 9. Database Checks & Integration Suites

- **Commands**: `pnpm db:check`, `pnpm erp:db:check`, `pnpm test:integration`, `pnpm erp:test:integration`
- **Result**: Integration tests requiring live MongoDB instances (`DATABASE_UNAVAILABLE` on 27017 and `ERP_DATABASE_UNAVAILABLE` on 27028) correctly failed-closed and skipped live database dependent suites, as no local MongoDB daemon was started in this review environment. This is the expected, safe behavior.

---

## 14. Summary of Quality Outcomes

| Quality Gate               | Web Application (`apps/web`) | ERP Application (`apps/erp`) | Monorepo Overall  |
| :------------------------- | :--------------------------: | :--------------------------: | :---------------: |
| **Strict TypeScript**      |     100% Pass (0 errors)     |     100% Pass (0 errors)     |     **PASS**      |
| **ESLint Static Analysis** |     0 warnings, 0 errors     |     0 warnings, 0 errors     |     **PASS**      |
| **Unit Test Suites**       |   45/45 Passed (205 tests)   |   32/32 Passed (225 tests)   | **430/430 PASS**  |
| **Production Build**       |      37/37 Routes Built      |      35/35 Routes Built      |   **ALL BUILT**   |
| **Font Assets Retained**   |     3/3 WOFF2 Preserved      |      2/2 TTF Preserved       | **5/5 PRESERVED** |

---

## 15. Remaining Non-Critical Defects & Known Observations

1. **Database Runtime Dependency**:
   - Integration tests and live browser E2E suites require starting the dedicated MongoDB replica sets (`rs0` on 27017 and `scottErpLocal` on 27028).
2. **Studio Working Draft Withdrawal**:
   - Editing a published article currently sets its status to draft, temporarily withdrawing it from public views until re-published. A dual published/draft staging model requires a future institutional architectural decision.

---

## 16. Existing Production Blockers (Deliberately Untouched)

1. **`ERP_MODE=PRODUCTION` Runtime Lockout**:
   - `apps/erp/src/server/config.ts` enforces `DEMO` or `LOCAL_TEST` modes and deliberately rejects production execution until formal production credentials and an approved external identity provider are provisioned.
2. **Live External Relays**:
   - Live SMTP dispatches, third-party AI keys, and cloud storage uploads remain safely disabled in favor of local test sinks (Mailpit, local quarantine).

---

## 17. Final Recommendation & Sign-Off

- **Staging / Local Acceptance Testing**: **GO (APPROVED)**  
  The codebase is architecturally sound, type-safe, lint-clean, unit-verified, and builds cleanly for production.
- **Direct Production Launch**: **NO-GO (PENDING RELEASE GATES)**  
  Pending explicit provisioning of production MongoDB replica sets, ClamAV daemon, institutional SMTP credentials, and formal sign-off on `ERP_MODE=PRODUCTION`.

---

_Report certified by Principal Software Architect & QA Automation Lead._
