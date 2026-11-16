# The Scott Science College — Production Environment Configuration Guide

**Document Reference**: `docs/SCOTT_PRODUCTION_ENVIRONMENT_GUIDE.md`  
**Application Suite**: Public College Website (`@scott/web`), Private Editorial Studio (`/studio`), and College Management ERP (`@scott/erp`)  
**Revision**: Final Production Release Candidate  
**Date**: 15 November 2026  
**Security Classification**: Institutional Confidential — Operational Reference

---

## 1. Architectural Environment Segregation

The Scott Science College digital platform enforces strict separation between the public-facing website/studio and the private management ERP:

- **Public Website & Studio (`apps/web`)**: Operates on `APP_URL=https://www.scott.edu.pk` with independent session secrets, database, and asset storage.
- **College Management ERP (`apps/erp`)**: Operates on `ERP_APP_ORIGIN=https://portal.scott.edu.pk` with isolated database, TOTP second-factor enforcement, private encrypted file quarantine, and independent user directories.

Under no circumstances should environment secrets, MongoDB connection strings, or cookie spaces be shared between these two applications.

---

## 2. Public Website & Editorial Studio Configuration (`apps/web`)

Configure these variables in `apps/web/.env.production.local` or inject them via container runtime secrets.

### 2.1 Core Runtime

| Variable                  | Type      | Default                    | Required | Description                                                                                                                |
| :------------------------ | :-------- | :------------------------- | :------- | :------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                | `enum`    | `production`               | **Yes**  | Must be set to `production` for optimized bundle execution and secure cookie topologies.                                   |
| `APP_URL`                 | `url`     | `https://www.scott.edu.pk` | **Yes**  | Canonical public HTTPS origin. No trailing slash. Must match TLS certificate and public DNS.                               |
| `PUBLIC_INDEXING`         | `boolean` | `false`                    | **Yes**  | Controls search engine crawling (`robots.txt` and `sitemap.xml`). Keep `false` until official college go-live approval.    |
| `LOCAL_CONTAINER_STAGING` | `boolean` | `false`                    | **Yes**  | Must remain `false` in production. Used only for local staging container test harnesses.                                   |
| `TRUST_PROXY`             | `boolean` | `true`                     | **Yes**  | Set to `true` when deployed behind NGINX, Caddy, Cloudflare, or AWS ALB to correctly evaluate client IP for rate-limiting. |

### 2.2 Database & Storage

| Variable         | Type     | Example / Format                                                                                                  | Required | Description                                                                                                                                                      |
| :--------------- | :------- | :---------------------------------------------------------------------------------------------------------------- | :------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`    | `string` | `mongodb://<db_user_credentials>@host1:27017,host2:27017/scott_web_prod?replicaSet=rs0&authSource=admin&tls=true` | **Yes**  | Dedicated production MongoDB replica set connection URI. Requires authenticated least-privilege credentials.                                                     |
| `MEDIA_ROOT`     | `path`   | `/var/data/scott-web/media`                                                                                       | **Yes**  | Absolute filesystem path for uploaded campus photography, prospectus documents, and approved media. Mode `0700` required.                                        |
| `SESSION_SECRET` | `string` | 96-character lowercase hex (48 bytes entropy)                                                                     | **Yes**  | Secret for signing `__Host-scott_web_session` cookies and CSRF tokens. Generate with: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |

### 2.3 Email & Security Integrations

| Variable            | Type      | Example / Format                                      | Required | Description                                                                                      |
| :------------------ | :-------- | :---------------------------------------------------- | :------- | :----------------------------------------------------------------------------------------------- |
| `SMTP_HOST`         | `string`  | `smtp.mailgun.org` / `smtp.sendgrid.net`              | **Yes**  | Outbound SMTP relay hostname. Must support TLS.                                                  |
| `SMTP_PORT`         | `number`  | `587` (STARTTLS) or `465` (SSL/TLS)                   | **Yes**  | SMTP relay port.                                                                                 |
| `SMTP_SECURE`       | `boolean` | `true` for 465, `false` for 587                       | **Yes**  | TLS connection setting.                                                                          |
| `SMTP_USER`         | `string`  | `postmaster@mg.scott.edu.pk`                          | **Yes**  | Authenticated SMTP username.                                                                     |
| `SMTP_PASSWORD`     | `string`  | `<API_KEY_OR_SECRET>`                                 | **Yes**  | Authenticated SMTP password. Never log or commit.                                                |
| `EMAIL_FROM`        | `string`  | `The Scott Science College <admissions@scott.edu.pk>` | **Yes**  | RFC-compliant sender header. Must be aligned with domain SPF and DKIM.                           |
| `EDITORIAL_EMAIL`   | `email`   | `principal@scott.edu.pk`                              | **Yes**  | Notification recipient for website inquiries and editorial review escalations.                   |
| `CLAMAV_HOST`       | `string`  | `clamav.internal` / `127.0.0.1`                       | **Yes**  | Hostname of the ClamAV daemon (`clamd`). In production, file uploads fail closed if unreachable. |
| `CLAMAV_PORT`       | `number`  | `3310`                                                | **Yes**  | Port for ClamAV streaming protocol (`zINSTREAM`).                                                |
| `ERP_PORTAL_ORIGIN` | `url`     | `https://portal.scott.edu.pk`                         | Optional | External destination for the website header "Portal" navigation button.                          |

---

## 3. College Management ERP Configuration (`apps/erp`)

Configure these variables in `apps/erp/.env.production.local` or inject them via container runtime secrets.

### 3.1 Core Runtime & Boundary Isolation

| Variable                 | Type     | Default                       | Required | Description                                                                                                          |
| :----------------------- | :------- | :---------------------------- | :------- | :------------------------------------------------------------------------------------------------------------------- |
| `ERP_MODE`               | `enum`   | `PRODUCTION`                  | **Yes**  | Must be set to `PRODUCTION`. Activates strict origin validation, TLS enforcement, and disables development bypasses. |
| `ERP_APP_ORIGIN`         | `url`    | `https://portal.scott.edu.pk` | **Yes**  | Canonical HTTPS origin for the private ERP portal. No trailing slash. Must match reverse proxy host.                 |
| `ERP_PUBLIC_WEBSITE_URL` | `url`    | `https://www.scott.edu.pk/`   | **Yes**  | Public website link for the sign-in header "Back to Website" navigation. Must end with a trailing slash.             |
| `ERP_DATABASE_NAME`      | `string` | `scott_erp_prod`              | **Yes**  | Dedicated database name. Must not be shared with the public website.                                                 |

### 3.2 Database & Session Security

| Variable             | Type     | Example / Format                                                                                                      | Required | Description                                                                                                                |
| :------------------- | :------- | :-------------------------------------------------------------------------------------------------------------------- | :------- | :------------------------------------------------------------------------------------------------------------------------- |
| `ERP_MONGODB_URI`    | `string` | `mongodb://<erp_runtime_credentials>@host1:27017,host2:27017/scott_erp_prod?replicaSet=rs0&authSource=admin&tls=true` | **Yes**  | Dedicated TLS replica set URI. The user must be restricted to `scott_erp_prod` with `readWrite` privileges.                |
| `ERP_SESSION_SECRET` | `string` | 96-character lowercase hex (48 bytes entropy)                                                                         | **Yes**  | Cryptographic key for opaque token hashing, field-level encryption, and recovery digests. Must differ from Website secret. |
| `ERP_FILE_ROOT`      | `path`   | `/var/data/scott-erp/private-files`                                                                                   | **Yes**  | Isolated filesystem mount for student submissions, payroll documents, and quarantined receipts. Permissions mode `0700`.   |

### 3.3 Email, Antivirus & AI Controls

| Variable                     | Type      | Example / Format                | Required | Description                                                                                              |
| :--------------------------- | :-------- | :------------------------------ | :------- | :------------------------------------------------------------------------------------------------------- |
| `ERP_MAIL_HOST`              | `string`  | `smtp.mailgun.org`              | **Yes**  | SMTP relay for password reset notices and account alerts.                                                |
| `ERP_MAIL_PORT`              | `number`  | `587`                           | **Yes**  | SMTP relay port.                                                                                         |
| `ERP_EXTERNAL_SENDS_ENABLED` | `boolean` | `false`                         | **Yes**  | Outbound email gate. Keep `false` until approved by administration to prevent unintentional test emails. |
| `ERP_ANTIVIRUS_PROVIDER`     | `enum`    | `clamav`                        | **Yes**  | Antivirus scanning engine. Set to `clamav` in production (`synthetic` only permitted in local tests).    |
| `ERP_CLAMAV_HOST`            | `string`  | `clamav.internal` / `127.0.0.1` | **Yes**  | ClamAV daemon host for real-time document streaming.                                                     |
| `ERP_CLAMAV_PORT`            | `number`  | `3310`                          | **Yes**  | ClamAV daemon TCP port.                                                                                  |
| `ERP_AI_PROVIDER`            | `literal` | `disabled`                      | **Yes**  | Must remain `disabled`. External cloud AI processing is prohibited by college data sovereignty policy.   |
| `ERP_AI_LOCAL_ADAPTER`       | `enum`    | `disabled`                      | **Yes**  | Internal deterministic assistant adapter (`disabled` or `deterministic`).                                |

---

## 4. Secret Generation Reference Commands

Generate cryptographically secure 96-hex secrets using Node.js native crypto:

```bash
# Generate Website SESSION_SECRET (48 bytes = 96 hex characters):
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# Generate ERP ERP_SESSION_SECRET (48 bytes = 96 hex characters):
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## 5. Security & Verification Rules

1. **Fail-Closed Guarantee**: Both applications evaluate their respective configuration on startup. If any required variable is missing, malformed, or violates security constraints (e.g. non-HTTPS origin in production, missing replica set, non-TLS database), the process immediately exits with a structured error.
2. **Zero In-Repo Credentials**: Under no circumstances should real passwords, API tokens, or secrets be committed to version control. Use `.env.production.local` or environment injection in deployment environments.
3. **Database Boundary Protection**: The ERP configuration strictly rejects connecting to database names beginning with `scott_local` or matching the website database.
