import { defineConfig } from '@playwright/test';
const uri =
  process.env.SCOTT_SHARED_TEST_URI ?? `mongodb://127.0.0.1:27018/scott_shared_e2e_${Date.now()}`;
if (!/^mongodb:\/\/127\.0\.0\.1:27018\/scott_shared_e2e_[a-z0-9_]+$/.test(uri))
  throw new Error('Shared tests require an isolated local database.');
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  },
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:3000',
    reuseExistingServer: false,
    timeout: 120000,
    env: { MONGODB_URI: uri, APP_URL: 'http://localhost:3000' },
  },
});
