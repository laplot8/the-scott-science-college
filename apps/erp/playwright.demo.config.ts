import { defineConfig } from '@playwright/test';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local', quiet: true });
if (
  process.env.ERP_MODE !== 'DEMO' ||
  process.env.ERP_DATABASE_NAME !== 'scott_erp_demo' ||
  process.env.ERP_APP_ORIGIN !== 'https://127.0.0.2:3443'
)
  throw Error('SYNTHETIC_DEMO_ONLY');
export default defineConfig({
  testDir: './tests/demo',
  workers: 1,
  timeout: 90000,
  reporter: [['list'], ['json', { outputFile: '../../.local/erp/phase17-demo-browser.json' }]],
  outputDir: './.local/demo-browser',
  use: {
    baseURL: 'https://127.0.0.2:3443',
    ignoreHTTPSErrors: true,
    trace: 'off',
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  },
  webServer: {
    command: 'node scripts/server.mjs start',
    url: 'https://127.0.0.2:3443/api/health',
    ignoreHTTPSErrors: true,
    reuseExistingServer: true,
    timeout: 120000,
    env: { ERP_ENV_FILE: '.env.local' },
  },
});
