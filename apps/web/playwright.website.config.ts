import { defineConfig } from '@playwright/test';
import { randomUUID } from 'node:crypto';
const uri =
  process.env.SCOTT_WEBSITE_TEST_URI ??
  `mongodb://127.0.0.1:27018/scott_website_e2e_${Date.now()}_${randomUUID().slice(0, 8)}`;
if (!/^mongodb:\/\/127\.0\.0\.1:27018\/scott_website_e2e_[a-z0-9_]+$/.test(uri))
  throw new Error('Website tests require an isolated local database.');
process.env.SCOTT_WEBSITE_TEST_URI = uri;
export default defineConfig({
  testDir: './tests/website-e2e',
  outputDir: './.local/playwright/website',
  workers: 1,
  timeout: 180000,
  expect: { timeout: 30000 },
  use: {
    baseURL: 'http://localhost:4000',
    trace: 'off',
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  },
  webServer: {
    command: 'pnpm exec next dev --hostname 127.0.0.1 --port 4000',
    url: 'http://localhost:4000',
    reuseExistingServer: false,
    timeout: 120000,
    env: { SCOTT_NEWS_E2E: '1', MONGODB_URI: uri, APP_URL: 'http://localhost:4000' },
  },
});
