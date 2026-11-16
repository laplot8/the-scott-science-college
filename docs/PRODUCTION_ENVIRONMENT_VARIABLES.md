# The Scott Science College — Production Environment Variables Dictionary

**Document Reference**: `docs/PRODUCTION_ENVIRONMENT_VARIABLES.md`  
**Date**: November 2026  
**Audience**: DevOps Engineers, Security Administrators & Release Managers  
**Status**: Authoritative Configuration Reference

---

## 1. Overview & Security Guidelines

The digital platform of The Scott Science College uses strictly separated configuration environments for the **Public Website & Studio (`apps/web`)** and the **Management ERP (`apps/erp`)**.

### Security Rules:

1. **Never Share Secrets**: Never reuse the same `SESSION_SECRET` or database connection between Web and ERP.
2. **Entropy Requirements**: All session secrets must be 96-character hexadecimal strings (representing 48 bytes / 384 bits of cryptographically secure random data).
3. **Storage Security**: Production `.env.production.local` files must be owned by the service user and given strict OS permissions (`chmod 0600`).
4. **Version Control Exclusion**: Environment files containing secrets are strictly excluded by `.gitignore` and must never be committed to git.

---

## 2. Public Website & Editorial Studio Variables (`apps/web`)

| Variable Name             | Required? |         Default         |   Security Level    | Purpose & Production Description                                                                             | Example Value                                                                     |
| :------------------------ | :-------: | :---------------------: | :-----------------: | :----------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- |
| `NODE_ENV`                |  **Yes**  |      `development`      |       Public        | Enforces optimized Next.js production build and disables development debugging.                              | `production`                                                                      |
| `APP_URL`                 |  **Yes**  | `http://localhost:3000` |       Public        | Canonical HTTPS origin for public website links, OpenGraph metadata, sitemaps, and robots.                   | `https://www.scott.edu.pk`                                                        |
| `PUBLIC_INDEXING`         |  **Yes**  |         `false`         |       Public        | Toggles public search engine indexing (`robots.txt` / `<meta name="robots">`). Keep `false` during staging.  | `true` (post-launch)                                                              |
| `LOCAL_CONTAINER_STAGING` |  **Yes**  |         `false`         |      Critical       | Enables local docker network bindings. Must strictly remain `false` in production.                           | `false`                                                                           |
| `MONGODB_URI`             |  **Yes**  |          None           | **Critical Secret** | Primary MongoDB replica set connection string. Must include authentication, replica set, and TLS parameters. | `mongodb://scott_web_credentials@db:27017/scott_web_prod?replicaSet=rs0&tls=true` |
| `SESSION_SECRET`          |  **Yes**  |          None           | **Critical Secret** | 96-char hex secret used to sign `scott_editor` cookies, hash tracking IDs, and encrypt OTP tokens.           | `e4b2...3f8a` (96 hex chars)                                                      |
| `MEDIA_ROOT`              | Optional  |     `.local/media`      |     Restricted      | Absolute directory path for persistent storage of uploaded media and admissions PDFs.                        | `/var/data/scott-web/media`                                                       |
| `SMTP_HOST`               |  **Yes**  |       `127.0.0.1`       |     Restricted      | Hostname or IP of the institutional production SMTP relay.                                                   | `smtp.mailgun.org`                                                                |
| `SMTP_PORT`               |  **Yes**  |         `1025`          |     Restricted      | SMTP port. 587 for STARTTLS, 465 for TLS.                                                                    | `587`                                                                             |
| `SMTP_SECURE`             |  **Yes**  |         `false`         |     Restricted      | Set `true` if port 465 (implicit TLS); `false` if port 587 (opportunistic STARTTLS).                         | `false`                                                                           |
| `SMTP_USER`               | Optional  |          Empty          |     **Secret**      | SMTP authentication username.                                                                                | `postmaster@mg.scott.edu.pk`                                                      |
| `SMTP_PASSWORD`           | Optional  |          Empty          |     **Secret**      | SMTP authentication password or API key.                                                                     | `<SECURE_SMTP_KEY>`                                                               |
| `EMAIL_FROM`              |  **Yes**  |          None           |       Public        | Verified RFC 5322 "From" header for admissions confirmations and receipts.                                   | `The Scott Science College <admissions@scott.edu.pk>`                             |
| `EDITORIAL_EMAIL`         |  **Yes**  |          None           |       Public        | Destination address for website inquiries, admissions escalation, and bug reports.                           | `info@scott.edu.pk`                                                               |
| `TRUST_PROXY`             |  **Yes**  |         `false`         |        High         | Set `true` when deployed behind a trusted proxy (NGINX/Cloudflare) that populates `X-Forwarded-For`.         | `true`                                                                            |
| `CLAMAV_HOST`             |  **Yes**  |          None           |     Restricted      | Hostname/IP of the private ClamAV scanning daemon. Uploads fail closed if unreachable.                       | `127.0.0.1` or `clamav.internal`                                                  |
| `CLAMAV_PORT`             |  **Yes**  |         `3310`          |     Restricted      | TCP port for the ClamAV daemon.                                                                              | `3310`                                                                            |
| `ERP_PORTAL_ORIGIN`       | Optional  |          Empty          |       Public        | Canonical HTTPS URL of the College ERP Portal for navigation links. Leave empty if portal is private.        | `https://portal.scott.edu.pk`                                                     |

---

## 3. College Management ERP Variables (`apps/erp`)

| Variable Name                | Required? |         Default          |   Security Level    | Purpose & Production Description                                                               | Example Value                                                                       |
| :--------------------------- | :-------: | :----------------------: | :-----------------: | :--------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------- |
| `ERP_MODE`                   |  **Yes**  |          `DEMO`          |      Critical       | Operating mode. Must be set to `PRODUCTION` for real institutional operation.                  | `PRODUCTION`                                                                        |
| `ERP_APP_ORIGIN`             |  **Yes**  | `https://127.0.0.2:3443` |      Critical       | Canonical HTTPS origin of the ERP portal. Enforces Host header checking and CSRF validation.   | `https://portal.scott.edu.pk`                                                       |
| `ERP_PUBLIC_WEBSITE_URL`     |  **Yes**  | `http://127.0.0.1:4720/` |       Public        | Canonical homepage URL of the public college website. Must end with a trailing slash.          | `https://www.scott.edu.pk/`                                                         |
| `ERP_DATABASE_NAME`          |  **Yes**  |     `scott_erp_demo`     |     Restricted      | Database name inside MongoDB dedicated to ERP records. Never share with Website database.      | `scott_erp_prod`                                                                    |
| `ERP_MONGODB_URI`            |  **Yes**  |           None           | **Critical Secret** | Dedicated connection string for ERP. Must connect with a strictly scoped user (`erp_runtime`). | `mongodb://erp_runtime_credentials@db:27017/scott_erp_prod?replicaSet=rs0&tls=true` |
| `ERP_SESSION_SECRET`         |  **Yes**  |           None           | **Critical Secret** | 96-char hex secret used to cryptographically sign `__Host-scott-erp` session cookies.          | `a8c1...9e42` (96 hex chars)                                                        |
| `ERP_FILE_ROOT`              |  **Yes**  |  `.local/private-files`  |     Restricted      | Absolute filesystem path for encrypted student attachments and salary documents.               | `/var/data/scott-erp/private-files`                                                 |
| `ERP_MAIL_HOST`              |  **Yes**  |       `127.0.0.2`        |     Restricted      | SMTP host for ERP administrative alerts and password reset links.                              | `smtp.mailgun.org`                                                                  |
| `ERP_MAIL_PORT`              |  **Yes**  |          `1035`          |     Restricted      | SMTP port for ERP.                                                                             | `587`                                                                               |
| `ERP_EXTERNAL_SENDS_ENABLED` |  **Yes**  |         `false`          |      Critical       | Master outbound gate. Set `false` until college administration approves external dispatch.     | `false` (until authorized)                                                          |
| `ERP_AI_PROVIDER`            |  **Yes**  |        `disabled`        |      Critical       | Third-party cloud AI integration. Strictly set to `disabled` for institutional privacy.        | `disabled`                                                                          |
| `ERP_AI_LOCAL_ADAPTER`       |  **Yes**  |        `disabled`        |     Restricted      | Internal workflow assistance adapter. Set to `disabled` or `deterministic`.                    | `disabled`                                                                          |

---

## 4. Key Generation Script

Execute this command in a secure terminal to generate production cryptographic secrets:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Ensure independent values are generated for `SESSION_SECRET` and `ERP_SESSION_SECRET`.

---

_Certified by Release Management & Security Engineering._
