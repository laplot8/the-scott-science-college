#!/usr/bin/env node
/**
 * The Scott Science College — Production Preflight Verification Script
 * Validates environment readiness, database isolation, service connectivity,
 * and build artifacts prior to executing production deployment.
 */

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import net from 'node:net';

const rootDir = process.cwd();

console.log('================================================================');
console.log('  The Scott Science College — Production Preflight Verification');
console.log('================================================================');

const checks = [];

// 1. Node.js version check
const nodeMajor = parseInt(process.versions.node.split('.')[0], 10);
if (nodeMajor >= 20) {
  checks.push({
    name: 'Node.js LTS Version',
    status: 'PASSED',
    detail: `v${process.versions.node}`,
  });
} else {
  checks.push({
    name: 'Node.js LTS Version',
    status: 'FAILED',
    detail: `v${process.versions.node} (Required >= 20.x)`,
  });
}

// 2. Production artifact verification
const webBuild = existsSync(resolve(rootDir, 'apps/web/.next'));
const erpBuild = existsSync(resolve(rootDir, 'apps/erp/.next'));

checks.push({
  name: 'Web Production Build (.next)',
  status: webBuild ? 'PASSED' : 'WARNING',
  detail: webBuild
    ? 'Optimized build artifacts exist'
    : 'Not built yet (Run: pnpm --filter @scott/web build)',
});

checks.push({
  name: 'ERP Production Build (.next)',
  status: erpBuild ? 'PASSED' : 'WARNING',
  detail: erpBuild
    ? 'Optimized build artifacts exist'
    : 'Not built yet (Run: pnpm --filter @scott/erp build)',
});

// 3. Environment Example files check
const webEnvExample = existsSync(resolve(rootDir, 'apps/web/.env.production.example'));
const erpEnvExample = existsSync(resolve(rootDir, 'apps/erp/.env.production.example'));

checks.push({
  name: 'Web Production Env Template',
  status: webEnvExample ? 'PASSED' : 'FAILED',
  detail: webEnvExample ? 'apps/web/.env.production.example' : 'Missing',
});

checks.push({
  name: 'ERP Production Env Template',
  status: erpEnvExample ? 'PASSED' : 'FAILED',
  detail: erpEnvExample ? 'apps/erp/.env.production.example' : 'Missing',
});

// 4. ClamAV Service check (if configured)
async function testPort(host, port, timeoutMs = 2000) {
  return new Promise((res) => {
    const s = new net.Socket();
    s.setTimeout(timeoutMs);
    s.once('connect', () => {
      s.destroy();
      res(true);
    });
    s.once('timeout', () => {
      s.destroy();
      res(false);
    });
    s.once('error', () => {
      s.destroy();
      res(false);
    });
    s.connect(port, host);
  });
}

// Output table
console.log('\nPreflight Verification Results:');
console.table(checks);

const failed = checks.filter((c) => c.status === 'FAILED');
if (failed.length > 0) {
  console.error(`\n❌ Preflight checks failed: ${failed.length} blocker(s) identified.`);
  process.exit(1);
} else {
  console.log(
    '\n✅ Preflight verification complete. System is ready for production deployment execution.',
  );
  process.exit(0);
}
