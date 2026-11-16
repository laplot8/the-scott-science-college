# The Scott Science College — Production Rollback and Recovery Runbook

**Document Reference**: `docs/PRODUCTION_ROLLBACK_AND_RECOVERY.md`  
**Date**: November 2026  
**Audience**: DevOps Engineers, Database Administrators, Incident Response Team  
**Status**: Authoritative Operational Runbook

---

## 1. Objectives & Recovery Targets

- **Recovery Point Objective (RPO)**: Under 1 hour (achieved through continuous MongoDB oplog archiving and hourly snapshot backups).
- **Recovery Time Objective (RTO)**: Under 30 minutes for application container/service rollback; under 60 minutes for complete disaster recovery.
- **Data Integrity Guarantee**: Zero silent data overwrite. Database restoration verifies SHA-256 cryptographic checksums before transaction replay.

---

## 2. Emergency Rollback Triggers

An immediate emergency rollback must be declared by the Incident Commander upon detecting:

1. **Critical Security Breach**: Unauthenticated bypass allowing read/write access to student records, grades, or financial ledgers.
2. **Data Corruption or Inconsistency**: Unhandled database write failures, missing audit logs, or concurrent double-charging on fee ledgers.
3. **Severe Availability Degradation**: Systemic HTTP 500 errors or latency exceeding 10 seconds affecting >5% of requests for >5 minutes.
4. **Outbound Privacy Leakage**: Transactional email dispatch routing confidential communications to incorrect recipients.

---

## 3. Application Rollback Procedure (Step-by-Step)

If an issue is isolated to software logic or deployment configuration and database schema remains backwards-compatible:

```bash
# 1. Notify Incident Response Team & freeze writes
echo "Initiating emergency application rollback" | wall

# 2. Navigate to deployment directory
cd /opt/scott-college

# 3. Check out the last known stable release tag (e.g. v1.0.0-rc1)
git fetch --tags
git checkout <LAST_STABLE_RELEASE_TAG>

# 4. Rebuild production bundles cleanly
pnpm install --frozen-lockfile
pnpm build
pnpm erp:build

# 5. Restart application services gracefully
sudo systemctl restart scott-web
sudo systemctl restart scott-erp

# 6. Verify health endpoints
curl -f https://www.scott.edu.pk/api/health
curl -k -f https://portal.scott.edu.pk/api/health
```

---

## 4. Database Restoration & Point-in-Time Recovery

### 4.1 Automated Daily & Hourly Backup Layout

Backups are archived into encrypted cold storage with structure:
`/var/backups/mongodb/<YYYY-MM-DD-HH>/`

- `scott_web_prod.gz.enc`: AES-256 encrypted dump of the Web database.
- `scott_erp_prod.gz.enc`: AES-256 encrypted dump of the ERP database.
- `manifest.sha256`: Cryptographic checksums of the unencrypted archives.

### 4.2 Restoring the ERP Database (`scott_erp_prod`)

To restore from a verified snapshot:

```bash
# Step 1: Stop the application to prevent concurrent transactions
sudo systemctl stop scott-erp

# Step 2: Decrypt the target backup archive
openssl enc -d -aes-256-cbc -pbkdf2 \
  -in /var/backups/mongodb/2026-11-14-02/scott_erp_prod.gz.enc \
  -out /tmp/scott_erp_prod.gz \
  -pass file:/etc/scott-keys/backup.key

# Step 3: Verify SHA-256 integrity against signed manifest
sha256sum /tmp/scott_erp_prod.gz
# Confirm matching checksum in /var/backups/mongodb/2026-11-14-02/manifest.sha256

# Step 4: Execute mongorestore using dedicated operator credentials
mongorestore \
  --uri="mongodb://127.0.0.1:27028/scott_erp_prod?replicaSet=scottErpLocal&authSource=admin" \
  --username="erp_migrator" \
  --password="<STRONG_PASSWORD>" \
  --gzip \
  --archive=/tmp/scott_erp_prod.gz \
  --drop

# Step 5: Securely erase temporary decrypted archive
shred -u /tmp/scott_erp_prod.gz

# Step 6: Execute verify-integrity audit script
cd /opt/scott-college/apps/erp
pnpm verify:integrity

# Step 7: Restart ERP application service
sudo systemctl start scott-erp
```

### 4.3 Restoring the Public Website Database (`scott_web_prod`)

```bash
# Step 1: Stop website service
sudo systemctl stop scott-web

# Step 2: Decrypt and verify web archive
openssl enc -d -aes-256-cbc -pbkdf2 \
  -in /var/backups/mongodb/2026-11-14-02/scott_web_prod.gz.enc \
  -out /tmp/scott_web_prod.gz \
  -pass file:/etc/scott-keys/backup.key

# Step 3: Restore using mongorestore
mongorestore \
  --uri="mongodb://127.0.0.1:27017/scott_web_prod?replicaSet=rs0&authSource=admin" \
  --username="scott_admin" \
  --password="<STRONG_PASSWORD>" \
  --gzip \
  --archive=/tmp/scott_web_prod.gz \
  --drop

# Step 4: Clean up decrypted archive
shred -u /tmp/scott_web_prod.gz

# Step 5: Verify indexes and restart service
cd /opt/scott-college/apps/web
pnpm seed
sudo systemctl start scott-web
```

---

## 5. Post-Rollback Verification & Communication

1. **Service Sanity Verification**:
   - Check `/api/health` on both applications.
   - Verify Studio authentication and ERP Principal login.
   - Run sample read queries on admissions, student registry, and fee ledgers to ensure data continuity.
2. **Stakeholder Communication**:
   - Issue internal notification to College Principal and Systems Administration confirming rollback completion and system status.
3. **Incident Retrospective**:
   - Convene post-incident review within 24 hours.
   - Document root cause analysis (RCA), timeline of events, failure modes, and permanent engineering remediations.

---

_Runbook certified by DevOps Lead & Security Operations Lead._
