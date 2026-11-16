# The Scott Science College — Production Deployment Guide

**Document Reference**: `docs/SCOTT_PRODUCTION_DEPLOYMENT_GUIDE.md`  
**Application Suite**: Public Website (`@scott/web`), Private Editorial Studio (`/studio`), Management ERP (`@scott/erp`)  
**Target Architecture**: Dual Isolated Next.js Standalone Services with ClamAV, NGINX Reverse Proxy, and MongoDB Replica Set  
**Date**: 15 November 2026  
**Status**: Authoritative Release Manual

---

## 1. Production Architecture Overview

The platform is designed to deploy cleanly on modern Linux server environments (Ubuntu 24.04 LTS or Debian 12 recommended) using either containerized orchestration (Docker Compose) or native systemd services.

```
                             [ Internet ]
                                  │
                                  ▼
                    [ NGINX Reverse Proxy ]
               Terminates TLS (Let's Encrypt / Wildcard)
                Enforces HSTS, CSP, and Security Headers
                      │                         │
         Host: www.scott.edu.pk       Host: portal.scott.edu.pk
                      │                         │
                      ▼                         ▼
            [@scott/web Runner]        [@scott/erp Runner]
            Port 3000 (Internal)       Port 3443 (Internal)
            Public Site + /studio      College Management ERP
                      │                         │
                      ├──────────┬──────────────┤
                      │          │              │
                      ▼          ▼              ▼
             [MongoDB Web]   [MongoDB ERP]  [ClamAV Daemon]
              scott_web_prod  scott_erp_prod  Port 3310 (zINSTREAM)
```

---

## 2. Infrastructure Prerequisites

### 2.1 Hardware Requirements

- **CPU**: 4 vCPUs minimum (8 vCPUs recommended for concurrent student report generation and media optimization)
- **RAM**: 8 GB minimum (16 GB recommended for running ClamAV in-memory virus signature database)
- **Storage**: 80 GB SSD minimum (dedicated storage volume mounted for `/var/data/scott-web/media` and `/var/data/scott-erp/private-files`)
- **Network**: Static public IP with DNS records configured:
  - `www.scott.edu.pk` (A record to server IP)
  - `scott.edu.pk` (A record to server IP)
  - `portal.scott.edu.pk` (A record to server IP)

### 2.2 Software Prerequisites

- **Operating System**: Ubuntu 24.04 LTS / Debian 12
- **Node.js**: Node.js v24.x LTS (`node --version` >= 24.18.0)
- **Package Manager**: pnpm v11.x (`npm install -g pnpm@11.25.0`)
- **Container Engine (Optional)**: Docker 26.x + Docker Compose v2.27+
- **Database**: MongoDB 8.0 Enterprise / Community configured as a Replica Set with TLS enabled
- **Antivirus Engine**: ClamAV 1.4+ daemon (`clamd`) running on port 3310

---

## 3. Database Preparation (MongoDB Replica Set)

The public website and ERP require two strictly independent databases with distinct user credentials.

### 3.1 Initialize Replica Set

Ensure the MongoDB server has replica set enabled in `/etc/mongod.conf`:

```yaml
replication:
  replSetName: 'rs0'
net:
  tls:
    mode: requireTLS
    certificateKeyFile: /etc/ssl/mongodb.pem
```

### 3.2 Create Database Users with Least Privilege

Connect via `mongosh` as administrator and create isolated database users:

```javascript
// 1. Website Application User
use admin;
db.createUser({
  user: "scott_web_app",
  pwd: "GENERATE_STRONG_PASSWORD_WEB",
  roles: [
    { role: "readWrite", db: "scott_web_prod" }
  ]
});

// 2. ERP Application User
db.createUser({
  user: "erp_runtime",
  pwd: "GENERATE_STRONG_PASSWORD_ERP",
  roles: [
    { role: "readWrite", db: "scott_erp_prod" }
  ]
});
```

---

## 4. Option A: Containerized Deployment (Recommended)

### 4.1 Clone Repository and Prepare Directories

```bash
git clone https://github.com/umarazamdev/the-scott-science-college.git /opt/scott-college
cd /opt/scott-college

# Create persistent storage directories with restricted permissions
sudo mkdir -p /var/data/scott-web/media /var/data/scott-erp/private-files
sudo chown -R 1000:1000 /var/data/scott-web /var/data/scott-erp
sudo chmod 700 /var/data/scott-web/media /var/data/scott-erp/private-files
```

### 4.2 Configure Production Environment Files

Create the production environment configurations from templates:

```bash
cp apps/web/.env.production.example apps/web/.env.production.local
cp apps/erp/.env.production.example apps/erp/.env.production.local

# Edit variables with production secrets, DB credentials, and SMTP configuration
nano apps/web/.env.production.local
nano apps/erp/.env.production.local
```

### 4.3 Build and Launch Containers

```bash
# Build production images and start services in background
docker compose -f compose.production.yaml up --build -d

# Verify all containers are healthy
docker compose -f compose.production.yaml ps
```

---

## 5. Option B: Native Systemd Deployment

### 5.1 Build Applications

```bash
cd /opt/scott-college

# Install exact frozen dependencies
pnpm install --frozen-lockfile

# Run preflight verification
node scripts/production-preflight.mjs

# Build production standalone applications
pnpm --filter @scott/web build
pnpm --filter @scott/erp build
```

### 5.2 Systemd Service Units

#### 1. Web Service (`/etc/systemd/system/scott-web.service`):

```ini
[Unit]
Description=The Scott Science College Public Website & Studio
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/scott-college/apps/web
EnvironmentFile=/opt/scott-college/apps/web/.env.production.local
Environment=NODE_ENV=production PORT=3000 HOSTNAME=127.0.0.1
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

#### 2. ERP Service (`/etc/systemd/system/scott-erp.service`):

```ini
[Unit]
Description=The Scott Science College Management ERP
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/scott-college/apps/erp
EnvironmentFile=/opt/scott-college/apps/erp/.env.production.local
Environment=NODE_ENV=production PORT=3443 ERP_MODE=PRODUCTION ERP_BIND_HOST=127.0.0.1 ERP_TLS_TERMINATED_BY_PROXY=true
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

#### 3. ERP Outbox Worker Service (`/etc/systemd/system/scott-erp-worker.service`):

```ini
[Unit]
Description=The Scott Science College ERP Outbox Background Worker
After=scott-erp.service

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/scott-college/apps/erp
EnvironmentFile=/opt/scott-college/apps/erp/.env.production.local
ExecStart=/usr/bin/node --conditions=react-server --import tsx scripts/worker.ts --watch
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Enable and start systemd services:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now scott-web scott-erp scott-erp-worker
```

---

## 6. NGINX Reverse Proxy and TLS Setup

### 6.1 Install NGINX & Certbot

```bash
sudo apt update
sudo apt install -y nginx certbot python3-certbot-nginx
```

### 6.2 Obtain TLS Certificates

```bash
sudo certbot certonly --nginx -d www.scott.edu.pk -d scott.edu.pk
sudo certbot certonly --nginx -d portal.scott.edu.pk
```

### 6.3 Deploy NGINX Configuration

```bash
sudo cp deploy/nginx/scott-college.conf /etc/nginx/sites-available/scott-college.conf
sudo ln -sf /etc/nginx/sites-available/scott-college.conf /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

---

## 7. Initial Administrator Provisioning

Once the ERP service is active and the database connection is verified:

```bash
# Execute the secure bootstrap script to initialize the first Principal account
pnpm --filter @scott/erp bootstrap
```

**Security Notice:**
The generated credentials are written to `.local/erp/bootstrap-login.json` with restricted `0600` permissions. The appointed Principal must sign in immediately at `https://portal.scott.edu.pk/sign-in`, enroll their TOTP authenticator using the on-screen scannable QR code, save their emergency recovery codes, change their initial password, and delete the bootstrap credentials file.

---

## 8. Health Checks & Verification

Verify the deployment status using the healthcheck endpoints:

```bash
# Check Public Website & Studio health:
curl -s -i https://www.scott.edu.pk/api/health
# Expected: HTTP/2 200 OK {"status":"ok","database":"connected"}

# Check College ERP health:
curl -s -i https://portal.scott.edu.pk/api/health
# Expected: HTTP/2 200 OK {"status":"ok","mode":"PRODUCTION"}
```

---

## 9. Backup and Disaster Recovery

### 9.1 Automated Daily Database Backup

Add a cron job to `/etc/cron.d/scott-college-backup`:

```bash
# Daily backup at 02:00 AM UTC
0 2 * * * root mongodump --uri="mongodb://db.internal:27017/scott_erp_prod?tls=true" --username=erp_runtime --password="${DB_PASS}" --gzip --archive=/var/backups/scott-erp-$(date +\%Y\%m\%d).gz
15 2 * * * root mongodump --uri="mongodb://db.internal:27017/scott_web_prod?tls=true" --username=scott_web_app --password="${DB_PASS}" --gzip --archive=/var/backups/scott-web-$(date +\%Y\%m\%d).gz
```

### 9.2 Restore Verification

To restore into an isolated recovery drill database without touching production:

```bash
mongorestore --uri="mongodb://db.internal:27017/scott_erp_recovery?tls=true" --username=admin --password="${ADMIN_PASS}" --gzip --archive=/var/backups/scott-erp-YYYYMMDD.gz --nsFrom="scott_erp_prod.*" --nsTo="scott_erp_recovery.*"
```

---

## 10. Rollback Procedure

If a deployed version experiences unexpected runtime defects:

1. **Standalone / Systemd Rollback**:

   ```bash
   cd /opt/scott-college
   # Check out the previously stable Git tag/commit
   git checkout <PREVIOUS_STABLE_COMMIT>
   pnpm install --frozen-lockfile
   pnpm --filter @scott/web build
   pnpm --filter @scott/erp build
   sudo systemctl restart scott-web scott-erp scott-erp-worker
   ```

2. **Containerized Rollback**:
   ```bash
   cd /opt/scott-college
   git checkout <PREVIOUS_STABLE_COMMIT>
   docker compose -f compose.production.yaml up --build -d
   ```
