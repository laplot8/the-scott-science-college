import { defineConfig } from '@playwright/test';
import { randomUUID } from 'node:crypto';
const uri =
  process.env.SCOTT_NEWS_TEST_URI ??
  `mongodb://127.0.0.1:27018/scott_news_e2e_${Date.now()}_${randomUUID().replaceAll('-', '')}`;
if (!/^mongodb:\/\/127\.0\.0\.1:27018\/scott_news_e2e_[a-z0-9_]+$/.test(uri))
  throw new Error('News browser tests require a separate loopback test database.');
process.env.SCOTT_NEWS_TEST_URI = uri;
export default defineConfig({
  testDir: './tests/news-e2e',
  outputDir: './.local/playwright/news',
  workers: 1,
  timeout: 90000,
  expect: { timeout: 30000 },
  use: {
    baseURL: 'http://localhost:3100',
    trace: 'retain-on-failure',
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  },
  webServer: {
    command: 'pnpm exec next dev --hostname 127.0.0.1 --port 3100',
    url: 'http://localhost:3100',
    reuseExistingServer: false,
    timeout: 120000,
    env: { SCOTT_NEWS_E2E: '1', MONGODB_URI: uri, APP_URL: 'http://localhost:3100' },
  },
});
