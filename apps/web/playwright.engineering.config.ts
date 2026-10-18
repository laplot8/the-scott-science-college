import { defineConfig } from '@playwright/test';
const uri =
  process.env.SCOTT_ENGINEERING_URI ??
  `mongodb://127.0.0.1:27018/scott_engineering_e2e_${Date.now()}`;
if (!/^mongodb:\/\/127\.0\.0\.1:27018\/scott_engineering_e2e_[a-z0-9_]+$/.test(uri))
  throw new Error('Engineering tests require an isolated loopback database.');
export default defineConfig({
  testDir: './tests/engineering-e2e',
  workers: 1,
  timeout: 180000,
  expect: { timeout: 20000 },
  outputDir: './.local/playwright/engineering-02',
  reporter: [
    ['list'],
    [
      'json',
      {
        outputFile: `${process.env.SCOTT_ENGINEERING_EVIDENCE_DIR ?? '../../docs/evidence/engineering-02'}/interaction-results.json`,
      },
    ],
  ],
  use: { baseURL: 'http://localhost:4300', trace: 'off' },
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
      },
    },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 4300',
    url: 'http://localhost:4300/',
    timeout: 180000,
    reuseExistingServer: false,
    env: {
      MONGODB_URI: uri,
      APP_URL: 'http://localhost:4300',
      SCOTT_NEWS_E2E: '1',
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: '1025',
      SMTP_SECURE: 'false',
      MAIL_DELIVERY_MODE: 'local',
      EMAIL_FROM: 'engineering@local.invalid',
      EDITORIAL_EMAIL: 'engineering-inbox@local.invalid',
      SMTP_USER: '',
      SMTP_PASSWORD: '',
      PUBLIC_INDEXING: 'false',
    },
  },
});
