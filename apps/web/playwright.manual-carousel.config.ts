import { defineConfig } from '@playwright/test';

const origin = new URL(process.env.SCOTT_SLIDESHOW_BASE_URL ?? 'http://127.0.0.1:4719');
if (
  origin.protocol !== 'http:' ||
  origin.hostname !== '127.0.0.1' ||
  !origin.port ||
  origin.username ||
  origin.password ||
  origin.href !== origin.origin + '/'
) {
  throw new Error('The Home and About suite requires an isolated HTTP loopback preview.');
}

export default defineConfig({
  testDir: './tests/interaction-e2e',
  testMatch: ['home-slideshow.spec.ts', 'home-about-polish.spec.ts'],
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  outputDir: './.local/playwright/home-about-polish',
  use: {
    baseURL: origin.origin,
    channel: 'chrome',
    viewport: { width: 1440, height: 1000 },
    serviceWorkers: 'block',
    reducedMotion: 'no-preference',
  },
});
