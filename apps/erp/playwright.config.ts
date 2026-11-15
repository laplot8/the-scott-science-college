import { defineConfig } from '@playwright/test';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.e2e.local', quiet: true });
if (process.env.ERP_DATABASE_NAME !== 'scott_erp_test_e2e')
  throw new Error('ERP_E2E_DATABASE_REFUSED');
export default defineConfig({
  globalSetup: './tests/e2e/setup.ts',
  globalTeardown: './tests/e2e/teardown.ts',
  testDir: './tests/e2e',
  workers: 1,
  timeout: 60000,
  expect: {
    timeout: 15000,
  },
  use: {
    baseURL: 'https://127.0.0.2:3444',
    ignoreHTTPSErrors: true,
    trace: 'off',
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  },
  webServer: {
    command: `node scripts/server.mjs ${process.env.ERP_E2E_BUILD === '1' ? 'start' : 'dev'}`,
    url: 'https://127.0.0.2:3444/api/health',
    ignoreHTTPSErrors: true,
    reuseExistingServer: true,
    timeout: 180000,
    env: {
      ERP_ENV_FILE: '.env.e2e.local',
      ERP_AI_LOCAL_ADAPTER: 'deterministic',
      ERP_SCENARIO_DATE: '2026-10-20',
    },
  },
});
