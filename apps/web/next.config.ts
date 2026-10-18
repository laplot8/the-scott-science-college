import type { NextConfig } from 'next';
import { historicRedirects } from './src/lib/seo/redirects';
const buildDirectory = process.env.SCOTT_BUILD_DIR ?? '.next';
if (!['.next', '.next-engineering'].includes(buildDirectory))
  throw new Error('Choose a supported local build directory.');
const testDirectory = process.env.SCOTT_E2E_BUILD_DIR ?? '.next-performance-e2e';
if (!['.next-news-e2e', '.next-performance-e2e'].includes(testDirectory))
  throw new Error('Choose a supported isolated browser-test directory.');
const config: NextConfig = {
  output: 'standalone',
  images: { loader: 'custom', loaderFile: './src/lib/media/image-loader.ts' },
  outputFileTracingIncludes: {
    // pnpm's native Sharp package also needs adjacent DLL/shared-library files.
    '/*': ['../../node_modules/.pnpm/@img+sharp-*/node_modules/@img/sharp-*/lib/**/*'],
  },
  outputFileTracingExcludes: {
    '/*': [
      './.env*',
      './.local/**/*',
      '../../.local/**/*',
      '../../release/**/*',
      '../../docs/evidence/**/*',
      '../../content/imports/**/*',
    ],
  },
  // Separate local browser-test output from the user's normal dev/build output.
  distDir:
    process.env.SCOTT_NEWS_E2E === '1' && process.env.NODE_ENV !== 'production'
      ? testDirectory
      : buildDirectory,
  poweredByHeader: false,
  devIndicators: false,
  trailingSlash: false,
  async redirects() {
    return historicRedirects.map(([source, destination]) => ({
      source,
      destination,
      permanent: true,
    }));
  },
  async headers() {
    return [
      ...['/studio/:path*', '/api/editor/:path*', '/api/auth/:path*'].map((source) => ({
        source,
        headers: [
          { key: 'Cache-Control', value: 'private, no-store, max-age=0' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      })),
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'" +
              (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '') +
              "; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src https://www.google.com/maps/embed; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
          },
        ],
      },
      {
        source: '/report-a-problem/follow-up',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Cache-Control', value: 'private, no-store, max-age=0' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
      {
        source: '/api/support/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Cache-Control', value: 'private, no-store, max-age=0' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
      {
        source: '/admissions/:path*',
        headers: [
          { key: 'Cache-Control', value: 'private, no-store, max-age=0' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
      {
        source: '/api/admissions/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'private, no-store, max-age=0' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
    ];
  },
};
export default config;
