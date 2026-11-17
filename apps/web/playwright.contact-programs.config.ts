import { defineConfig } from '@playwright/test';
import { randomUUID } from 'node:crypto';
const uri =
  process.env.SCOTT_CONTACT_TEST_URI ??
  `mongodb://127.0.0.1:27018/scott_contact_e2e_${Date.now()}_${randomUUID().slice(0, 8)}`;
if (!/^mongodb:\/\/127\.0\.0\.1:27018\/scott_contact_e2e_[a-z0-9_]+$/.test(uri))
  throw new Error('Contact/program tests require a separate loopback test database.');
process.env.SCOTT_CONTACT_TEST_URI = uri;
export default defineConfig({
  testDir: './tests/contact-programs-e2e',
  outputDir: './.local/playwright/contact-programs',
  workers: 1,
  timeout: 180000,
  expect: { timeout: 30000 },
  use: {
    baseURL: 'http://localhost:3300',
    trace: 'retain-on-failure',
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  },
  webServer: {
    command: 'pnpm exec next dev --hostname 127.0.0.1 --port 3300',
    url: 'http://localhost:3300',
    reuseExistingServer: false,
    timeout: 180000,
    env: { SCOTT_NEWS_E2E: '1', MONGODB_URI: uri, APP_URL: 'http://localhost:3300' },
  },
});
