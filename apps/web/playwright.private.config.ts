import { defineConfig } from '@playwright/test';
import { randomUUID } from 'node:crypto';
const uri =
  process.env.SCOTT_PRIVATE_TEST_URI ??
  `mongodb://127.0.0.1:27018/scott_private_e2e_${Date.now()}_${randomUUID().slice(0, 8)}`;
if (!/^mongodb:\/\/127\.0\.0\.1:27018\/scott_private_e2e_[a-z0-9_]+$/.test(uri))
  throw new Error('Private workflow tests require an isolated database.');
process.env.SCOTT_PRIVATE_TEST_URI = uri;
export default defineConfig({
  testDir: './tests/private-e2e',
  outputDir: './.local/playwright/private',
  workers: 1,
  timeout: 180000,
  expect: { timeout: 30000 },
  use: {
    baseURL: 'http://localhost:3900',
    trace: 'off',
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  },
  webServer: {
    command: 'pnpm exec next dev --hostname 127.0.0.1 --port 3900',
    url: 'http://localhost:3900',
    reuseExistingServer: false,
    timeout: 120000,
    env: { SCOTT_NEWS_E2E: '1', MONGODB_URI: uri, APP_URL: 'http://localhost:3900' },
  },
});
