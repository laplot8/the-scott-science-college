import { defineConfig } from '@playwright/test';
const uri =
  process.env.SCOTT_PRIVATE_PRODUCTION_URI ??
  `mongodb://127.0.0.1:27018/scott_private_production_${Date.now()}`;
if (!/^mongodb:\/\/127\.0\.0\.1:27018\/scott_private_production_[0-9]+$/.test(uri))
  throw new Error('Production acceptance requires an isolated loopback database.');
process.env.SCOTT_PRIVATE_PRODUCTION_URI = uri;
export default defineConfig({
  testDir: './tests/private-production',
  outputDir: './.local/playwright/private-production',
  workers: 1,
  timeout: 60000,
  expect: { timeout: 15000 },
  use: {
    baseURL: 'http://localhost:3901',
    trace: 'off',
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  },
  webServer: {
    command: 'node scripts/start-private-production.mjs',
    url: 'http://localhost:3901',
    reuseExistingServer: false,
    timeout: 120000,
    env: {
      MONGODB_URI: uri,
      APP_URL: 'http://localhost:3901',
      CLAMAV_HOST: '',
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: '1025',
      HOSTNAME: '127.0.0.1',
      PORT: '3901',
    },
  },
});
