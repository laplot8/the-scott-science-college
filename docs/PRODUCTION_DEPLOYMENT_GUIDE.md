# The Scott Science College — Production Deployment Guide

**Document Reference**: `docs/PRODUCTION_DEPLOYMENT_GUIDE.md`  
**Date**: November 2026  
**Audience**: DevOps Engineers, System Administrators & Release Managers  
**Status**: Production Standard Runbook

---

## 1. System Architecture & Prerequisites

### 1.1 Infrastructure Requirements

- **Operating System**: Linux (Ubuntu 22.04 / 24.04 LTS recommended) or hardened container runtime.
- **Node.js**: Active LTS Node.js 24 (Node 24.x) with corepack enabled.
- **Package Manager**: `pnpm` (version 9.x or later).
- **Database Engine**: MongoDB Community / Enterprise Server 8.0+ running as a **Replica Set** (`rs0`). _Replica set is mandatory for transactions and change streams._
- **Antivirus Daemon**: ClamAV (`clamd`) running on localhost or private internal network (TCP port 3310).
- **SMTP Gateway**: Institutional SMTP relay (e.g., Mailgun, SendGrid, Amazon SES, or on-premise Microsoft Exchange).
- **Reverse Proxy / TLS Ingress**: NGINX, Caddy, or Cloudflare edge terminating TLS 1.3 with valid institutional certificates.

### 1.2 Dedicated Domain Layout

- Public Website & Studio: `https://www.scott.edu.pk`
- Private Management ERP: `https://portal.scott.edu.pk`

---

## 2. Pre-Deployment Staging Setup

### 2.1 Clone Repository & Install Clean Dependencies

```bash
# Clone the repository
git clone <git-repo-url> /opt/scott-college
cd /opt/scott-college

# Install frozen dependencies
pnpm install --frozen-lockfile
```

### 2.2 Configure Production Environment Files

Copy the production environment templates:

```bash
cp apps/web/.env.production.example apps/web/.env.production.local
cp apps/erp/.env.production.example apps/erp/.env.production.local
```

#### Secure Secret Generation

Generate independent 384-bit (48-byte) cryptographic secrets for each application:

```bash
# Generate secret for Web & Studio
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# Generate secret for ERP
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Paste these keys into `SESSION_SECRET` (`apps/web`) and `ERP_SESSION_SECRET` (`apps/erp`).

---

## 3. Database Initialization & Schema Migrations

### 3.1 Website Database Initialization

Run index creation and schema validation for the public website:

```bash
# Verify database connection
pnpm db:check

# Initialize indexes and schema constraints
pnpm seed
```

### 3.2 ERP Database Migration

Run database migrations for all ERP modules (identity, registry, timetable, attendance, learning, assessments, fees, payroll, communications, reports):

```bash
# Verify ERP database connectivity
pnpm erp:db:check

# Execute idempotent schema migrations
pnpm erp:migrate
```

---

## 4. Initial Administrator Provisioning

Never insert hardcoded passwords or default accounts. Both applications provide dedicated CLI provisioning scripts that accept credentials securely via environment variables or interactive prompts.

### 4.1 Provision First Website Administrator (`WebsiteAdmin`)

```bash
cd apps/web
EDITOR_EMAIL="principal@scott.edu.pk" \
EDITOR_NAME="College Principal" \
EDITOR_ROLE="WebsiteAdmin" \
EDITOR_PASSWORD="<STRONG_HIGH_ENTROPY_PASSWORD>" \
pnpm editor:create
```

### 4.2 Provision First ERP Principal Account (`Principal`)

```bash
cd ../erp
ERP_ADMIN_EMAIL="principal@scott.edu.pk" \
ERP_ADMIN_NAME="College Principal" \
ERP_ADMIN_ROLE="Principal" \
ERP_ADMIN_PASSWORD="<STRONG_HIGH_ENTROPY_PASSWORD>" \
pnpm admin:create
```

_Note: Passwords must be at least 15 characters and are never written to disk or recorded in logs._

---

## 5. Production Application Build

Compile the Next.js applications into optimized standalone production bundles:

```bash
cd /opt/scott-college

# Build Public Website & Editorial Studio
pnpm build

# Build College Management ERP
pnpm erp:build
```

---

## 6. Process Management Configuration (systemd)

### 6.1 Public Website Systemd Unit (`/etc/systemd/system/scott-web.service`)

```ini
[Unit]
Description=The Scott Science College Public Website & Studio
After=network.target mongod.service clamav-daemon.service

[Service]
Type=simple
User=scottapp
WorkingDirectory=/opt/scott-college/apps/web
Environment=NODE_ENV=production
EnvironmentFile=/opt/scott-college/apps/web/.env.production.local
ExecStart=/usr/bin/node scripts/start-production.mjs
Restart=always
RestartSec=5
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
```

### 6.2 Management ERP Systemd Unit (`/etc/systemd/system/scott-erp.service`)

```ini
[Unit]
Description=The Scott Science College Management ERP Portal
After=network.target mongod.service

[Service]
Type=simple
User=scotterp
WorkingDirectory=/opt/scott-college/apps/erp
Environment=NODE_ENV=production
EnvironmentFile=/opt/scott-college/apps/erp/.env.production.local
ExecStart=/usr/bin/node scripts/server.mjs start
Restart=always
RestartSec=5
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
```

### 6.3 Enable & Start Services

```bash
sudo systemctl daemon-reload
sudo systemctl enable scott-web scott-erp
sudo systemctl start scott-web scott-erp
```

---

## 7. Reverse Proxy & NGINX Configuration

```nginx
# ==============================================================================
# Public Website & Editorial Studio: https://www.scott.edu.pk
# ==============================================================================
server {
    listen 443 ssl http2;
    server_name www.scott.edu.pk scott.edu.pk;

    ssl_certificate /etc/letsencrypt/live/www.scott.edu.pk/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/www.scott.edu.pk/privkey.pem;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Maximum upload size for inquiry and job attachments
    client_max_body_size 25M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}

# ==============================================================================
# Private Management ERP: https://portal.scott.edu.pk
# ==============================================================================
server {
    listen 443 ssl http2;
    server_name portal.scott.edu.pk;

    ssl_certificate /etc/letsencrypt/live/portal.scott.edu.pk/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/portal.scott.edu.pk/privkey.pem;

    # ERP Security headers
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Robots-Tag "noindex, nofollow" always;

    client_max_body_size 10M;

    location / {
        proxy_pass https://127.0.0.2:3443;
        proxy_ssl_verify off; # For internal loopback TLS proxy
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## 8. Post-Deployment Verification Checklist

1. **Verify Health Endpoints**:
   - `curl -f https://www.scott.edu.pk/api/health` -> Expect HTTP 200 `{ "status": "healthy" }`.
   - `curl -k -f https://portal.scott.edu.pk/api/health` -> Expect HTTP 200 `{ "ok": true }`.
2. **Verify Studio Login**:
   - Navigate to `https://www.scott.edu.pk/studio`.
   - Sign in using the provisioned `WebsiteAdmin` credentials.
   - Confirm access to Admissions, News, Inquiries, and Settings.
3. **Verify ERP Portal Login**:
   - Navigate to `https://portal.scott.edu.pk/sign-in`.
   - Sign in using the provisioned `Principal` credentials.
   - Confirm access to Dashboard, Registry, Timetable, and Audit Logs.
4. **Outbound Email Verification**:
   - Submit a test inquiry on `/contact`.
   - Verify receipt delivery in the destination inbox.

---

_Runbook prepared by Senior DevOps & Release Engineering Lead._
