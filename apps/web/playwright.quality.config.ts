import { defineConfig } from '@playwright/test';
const uri =
  process.env.SCOTT_QUALITY_URI ?? `mongodb://127.0.0.1:27018/scott_quality_e2e_${Date.now()}`;
if (!/^mongodb:\/\/127\.0\.0\.1:27018\/scott_quality_e2e_[a-z0-9_]+$/.test(uri))
  throw new Error('Quality checks require an isolated local database.');
process.env.SCOTT_QUALITY_URI = uri;
process.env.SCOTT_QUALITY_HTTPS = process.env.SCOTT_QUALITY_HTTPS === '0' ? '0' : '1';
const origin =
  process.env.SCOTT_QUALITY_HTTPS === '1' ? 'https://localhost:4100' : 'http://localhost:4100';
process.env.SCOTT_QUALITY_ORIGIN = origin;
export default defineConfig({
  testDir: './tests/quality-e2e',
  outputDir: './.local/playwright/quality',
  workers: 1,
  timeout: 240000,
  expect: { timeout: 20000 },
  reporter: [
    ['list'],
    [
      'json',
      {
        outputFile: `${process.env.SCOTT_QUALITY_EVIDENCE_DIR ?? '../../docs/evidence/phase-23'}/quality-results.json`,
      },
    ],
  ],
  use: { baseURL: origin, trace: 'off', ignoreHTTPSErrors: true },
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
    command:
      process.env.SCOTT_QUALITY_HTTPS === '1'
        ? 'node scripts/start-quality-https.mjs'
        : 'pnpm exec next start --hostname 127.0.0.1 --port 4100',
    url: origin,
    ignoreHTTPSErrors: true,
    reuseExistingServer: false,
    timeout: 120000,
    env: {
      MONGODB_URI: uri,
      APP_URL: origin,
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: '1025',
      PUBLIC_INDEXING: 'false',
    },
  },
});
