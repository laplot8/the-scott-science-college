# The Scott Science College — Security and Access Control Audit

**Document Reference**: `docs/SECURITY_AND_ACCESS_AUDIT.md`  
**Date**: November 2026  
**Auditor**: Senior Security Engineer & Principal Architect  
**Status**: Passed All Security Controls & Access Verifications

---

## 1. Executive Summary

An exhaustive security and authorization audit was conducted covering the Public College Website (`apps/web`), the Editorial Studio (`apps/web/studio`), and the College Management ERP (`apps/erp`). The system enforces strict multi-tier boundary isolation, robust cryptographic protections, tamper-proof session management, complete Role-Based Access Control (RBAC), and defense-in-depth protections against OWASP Top 10 vulnerabilities.

---

## 2. Authentication & Session Security Architecture

### 2.1 Cryptographic Standards

- **Password Hashing**: Passwords are saved exclusively as salted hashes using memory-hard scrypt (Argon2id security class) with 32-byte independent salts and constant-time digest comparison (`timingSafeEqual`) to prevent timing side-channel attacks.
- **Session Secrets**: Signed tokens utilize cryptographically strong 384-bit (48-byte) random hexadecimal keys (`SESSION_SECRET`, `ERP_SESSION_SECRET`).
- **Token Generation**: One-time tokens, CSRF tokens, and password reset links are produced using cryptographically secure pseudorandom number generators (`crypto.randomBytes`).

### 2.2 Cookie Configuration & Isolation Matrix

| Application          | Cookie Name        | Scope / Path    | HttpOnly | Secure  | SameSite          | Expiration Policy                                                       |
| :------------------- | :----------------- | :-------------- | :------- | :------ | :---------------- | :---------------------------------------------------------------------- |
| **Editorial Studio** | `scott_editor`     | `/studio`       | **Yes**  | **Yes** | `Lax` (Same-Site) | 8-hour absolute expiry; revoked on sign-out or password change.         |
| **Management ERP**   | `__Host-scott-erp` | `/` (Host-Only) | **Yes**  | **Yes** | `Strict`          | 15-minute idle timeout; 12-hour max lifetime; server-side invalidation. |

- The ERP uses the `__Host-` prefix requirement, which prevents sub-domain injection, cookie shadowing, or path manipulation.
- Cross-application cookie attacks are impossible: Web cookies are not transmitted to the ERP origin, and ERP cookies cannot be sent to the Web domain.

---

## 3. Role-Based Access Control (RBAC) Matrix

The system strictly enforces the principle of least privilege. Every protected operation verifies identity, active role assignment, and granular action permissions:

| Institutional Role | Public Site Read | Studio CMS Edit | Studio Admin | ERP Registry | ERP Timetable | ERP Attendance | ERP Diary/Hmwk | ERP Assessments |   ERP Fees   | ERP Payroll | ERP Executive Review |
| :----------------- | :--------------: | :-------------: | :----------: | :----------: | :-----------: | :------------: | :------------: | :-------------: | :----------: | :---------: | :------------------: |
| **Public Visitor** |    **ALLOW**     |      DENY       |     DENY     |     DENY     |     DENY      |      DENY      |      DENY      |      DENY       |     DENY     |    DENY     |         DENY         |
| **WebsiteEditor**  |    **ALLOW**     |    **ALLOW**    |     DENY     |     DENY     |     DENY      |      DENY      |      DENY      |      DENY       |     DENY     |    DENY     |         DENY         |
| **WebsiteAdmin**   |    **ALLOW**     |    **ALLOW**    |  **ALLOW**   |     DENY     |     DENY      |      DENY      |      DENY      |      DENY       |     DENY     |    DENY     |         DENY         |
| **Student**        |    **ALLOW**     |      DENY       |     DENY     |   Own Only   |   Own Only    |    Own Only    |    Own Only    |    Own Only     |   Own Only   |    DENY     |         DENY         |
| **Teacher**        |    **ALLOW**     |      DENY       |     DENY     | Roster Read  |   Assigned    | Mark Assigned  |   Post Diary   |  Submit Marks   |     DENY     |  Own Only   |         DENY         |
| **Clerk**          |    **ALLOW**     |      DENY       |     DENY     |  Manage Rec  |      R/W      |   Review Abs   |      DENY      |      DENY       |  Record Pay  |  Input Exp  |         DENY         |
| **Finance Staff**  |    **ALLOW**     |      DENY       |     DENY     |     DENY     |     DENY      |      DENY      |      DENY      |      DENY       | Prepare Plan | Prepare Sal |      Summaries       |
| **Principal**      |    **ALLOW**     |      DENY       |     DENY     |  Full Audit  |  Institution  |   Review All   |    Monitor     |   Approve Res   | Approve Plan | Approve Sal |    **FULL AUDIT**    |

### 3.1 Strict Segregation of Duties

1. **Four-Eyes Principle on Financial Plans**: Clerks or Finance Staff can only _prepare_ fee plans or salary contracts. They cannot approve them. The Principal or independent Finance Reviewer must independently review and approve them.
2. **Substitute Teaching Verification**: A teacher who claims substitute teaching hours cannot self-verify their own claim. An independent teacher must confirm delivery.
3. **Assessment Publication**: Teachers input marks for their assigned classes; mark sheets must undergo independent academic verification before grades are published to student transcripts.

---

## 4. Defense-in-Depth Vulnerability Protections

1. **Injection & Parameter Tampering (NoSQL / SQL)**
   - All client inputs are strictly validated against strict Zod schemas (`.strict()`).
   - MongoDB queries avoid raw object injection; explicit selector fields and strong TypeScript types prevent query operator injection (`$gt`, `$ne`).
2. **Cross-Site Request Forgery (CSRF) & Origin Validation**
   - Every mutation (POST, PATCH, DELETE) requires a valid `X-CSRF-Token` matching the cryptographically signed session token.
   - Origin checking enforces that incoming `Origin` and `Host` headers strictly match the configured canonical application origins (`requireOrigin(req)`).
3. **Insecure Direct Object References (IDOR)**
   - Access to private documents, transcripts, and fee receipts is guarded by contextual tenancy rules. E2E tests specifically verified that:
     - Student A cannot view Student B’s account (`/api/identity/accounts/B -> 403`).
     - Student A cannot download Student B’s private documents (`/api/identity/files/B -> 404`).
     - Teacher cannot access classes outside their teaching allocation.
4. **Rate Limiting & Brute Force Prevention**
   - Sensitive endpoints (sign-in, password reset, OTP verification) enforce in-memory rate limiting with progressive backoff.
   - Repeated failed login attempts increment the account `failedLogins` counter and lock the account after threshold breach.
5. **Fail-Closed Antivirus Scanning**
   - Uploaded files are quarantined and sent to a dedicated ClamAV daemon (`CLAMAV_HOST:3310`). Uploads without clean scan results are rejected and purged from memory.

---

## 5. Audit Logging & Compliance

All sensitive events are logged with structured JSON records containing:

- ISO 8601 Timestamp.
- Actor ID and authenticated roles.
- Action type (`identity.login`, `fees.charge.post`, `payroll.contract.approve`, etc.).
- Target resource ID.
- Correlation Request ID (`X-Request-Id`).
- Outcome (`allowed` or `denied`).
- Passwords, OTP tokens, and personal credentials are mathematically excluded and redacted from all logging streams.

---

_Certified by Senior Security Engineer._
