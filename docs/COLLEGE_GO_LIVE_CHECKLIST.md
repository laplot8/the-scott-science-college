# The Scott Science College — Institutional Go-Live Checklist

**Document Reference**: `docs/COLLEGE_GO_LIVE_CHECKLIST.md`  
**Date**: November 2026  
**Audience**: College Administration, Board of Governors, Academic Council, IT & DevOps  
**Status**: Formal Institutional Release Gate

---

## 1. Overview & Purpose

This document specifies the mandatory administrative, legal, financial, and technical gates that must be formally certified before public DNS cutover and institutional go-live of The Scott Science College digital platform.

---

## 2. Institutional Governance & Policy Sign-Off Gates

| Governance Item                          | Responsible Authority       | Policy Details & Requirements                                                                                      |   Approval Status    |
| :--------------------------------------- | :-------------------------- | :----------------------------------------------------------------------------------------------------------------- | :------------------: |
| **Public Website Content & Photography** | Principal & Editorial Board | Approval of official college history, faculty profiles, and published campus photography.                          | [ ] PENDING SIGN-OFF |
| **Admissions Intake & Requirements**     | Admissions Committee        | Approval of intake session dates (e.g. Fall 2027), program eligibility rules, and intake open/closed toggles.      | [ ] PENDING SIGN-OFF |
| **Academic Calendar & Attendance Rules** | Academic Council            | Approval of official term start/end dates, holiday schedules, and the 7-day attendance backdating boundary.        | [ ] PENDING SIGN-OFF |
| **Grading Schemes & Transcripts**        | Examination Controller      | Formal ratification of grading bands (A+, A, B, C, D, F percentage ranges) and official transcript templates.      | [ ] PENDING SIGN-OFF |
| **Fee Structure & Concessions**          | Board of Governors          | Ratification of official tuition, laboratory, and library fee amounts per program; approval of scholarship quotas. | [ ] PENDING SIGN-OFF |
| **Employee Salaries & Substitutions**    | HR & Finance Directorate    | Approval of verified faculty salary rates, hourly substitute teaching remuneration, and expense categories.        | [ ] PENDING SIGN-OFF |
| **Privacy Policy & Terms of Service**    | College Legal Counsel       | Formal legal review and ratification of public privacy notices, student consent terms, and data retention rules.   | [ ] PENDING SIGN-OFF |

---

## 3. Infrastructure & Technical Readiness Gates

| Technical Gate              | Responsible Lead       | Verification Procedure & Acceptance Criteria                                                             |         Status         |
| :-------------------------- | :--------------------- | :------------------------------------------------------------------------------------------------------- | :--------------------: |
| **Automated Quality Gates** | QA Automation Lead     | 100% passing tests: 426 unit tests, 284 integration tests, 55 browser E2E tests across Web & ERP.        |       **PASSED**       |
| **Production Builds**       | Senior DevOps Engineer | Successful compilation of all 35 routes in `apps/web` and all 35 routes in `apps/erp`.                   |       **PASSED**       |
| **Demo Elimination Audit**  | Security Architect     | Zero demo environment banners, prototype badges, or sample account suggestions in production.            |       **PASSED**       |
| **Database Provisioning**   | Database Administrator | Dedicated MongoDB 8 replica set (`rs0`) with TLS and separate `scott_web_prod` / `scott_erp_prod` users. | [ ] READY TO PROVISION |
| **Antivirus Scanner**       | Systems Administrator  | Production ClamAV daemon running on internal network (`CLAMAV_HOST:3310`) with fresh signatures.         | [ ] READY TO PROVISION |
| **Production SMTP Gateway** | IT Infrastructure Lead | Verified institutional SMTP credentials configured for transactional emails and password resets.         | [ ] READY TO CONFIGURE |
| **SSL / TLS Certificates**  | Systems Administrator  | Valid TLS 1.3 certificates provisioned for `www.scott.edu.pk` and `portal.scott.edu.pk`.                 |   [ ] READY TO ISSUE   |

---

## 4. Go-Live Day Cutover Sequence (Step-by-Step)

```
[T-4 Hours] Infrastructure Final Verification
  ├── Verify MongoDB replica set health and automated backup snapshot schedule.
  ├── Verify ClamAV daemon connectivity and signature database freshness.
  └── Verify production SMTP relay connectivity with a test dispatch.

[T-2 Hours] Code Deployment & Administrator Provisioning
  ├── Deploy verified production release tag to application servers.
  ├── Execute database schema migrations: `pnpm migrate` and `pnpm erp:migrate`.
  ├── Provision initial WebsiteAdmin via `pnpm editor:create`.
  ├── Provision initial ERP Principal via `pnpm erp:admin:create`.
  └── Launch background systemd services: `scott-web` and `scott-erp`.

[T-1 Hour] Internal Staging Sanity Verification
  ├── Verify health endpoints: `/api/health` returns HTTP 200 on both applications.
  ├── Log into Editorial Studio (`/studio`) and verify content and settings desks.
  ├── Log into ERP (`/sign-in`) and verify Dashboard, Registry, Timetable, and Audit logs.
  └── Execute one end-to-end inquiry submission on `/contact` and verify email delivery.

[T-0] DNS Cutover & Public Announcement
  ├── Update public DNS A/CNAME records:
  │     www.scott.edu.pk  -->  Production Ingress IP
  │     portal.scott.edu.pk -->  Production Ingress IP
  ├── Monitor DNS propagation globally.
  └── Toggle `PUBLIC_INDEXING=true` in `apps/web` once verified by college leadership.

[T+1 Hour] Post-Launch Monitoring
  ├── Monitor real-time access logs and application error rates.
  ├── Confirm zero 500 errors on public inquiries and user logins.
  └── Verify automated backup execution.
```

---

## 5. Emergency Rollback Triggers

Immediate rollback to the maintenance state or prior release must be initiated if:

1. Production database connectivity is lost or replica set loses consensus.
2. Unauthenticated access allows viewing student academic or financial records.
3. Outbound SMTP dispatches unauthorized messages or exposes student data.
4. Core login flows fail with unhandled 500 errors across multiple browsers.

---

_Checklist approved for Release Management Operations._
