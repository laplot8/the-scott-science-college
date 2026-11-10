import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import {
  isLocalWebsiteRuntime,
  normalizeTrustedWebsiteUrl,
  resolvePublicWebsiteUrl,
} from '@/lib/public-website-url';

const navigation = vi.hoisted(() => ({ pathname: '/sign-in' }));
vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
}));
vi.mock('next/link', () => ({
  default: (props: AnchorHTMLAttributes<HTMLAnchorElement> & { children?: ReactNode }) => (
    <a {...props} />
  ),
}));
vi.mock('next/image', () => ({
  default: ({ alt = '' }: { alt?: string }) => <span role="img" aria-label={alt} />,
}));

import Layout from '@/app/layout';
import { HeaderWebsiteLink } from '@/components/header-website-link';

beforeEach(() => {
  navigation.pathname = '/sign-in';
});

describe('public website URL resolution for ERP sign-in navigation', () => {
  it('uses the configured active local preview URL in local development and demo modes', () => {
    expect(
      resolvePublicWebsiteUrl({
        NODE_ENV: 'production',
        ERP_MODE: 'DEMO',
        ERP_PUBLIC_WEBSITE_URL: 'http://127.0.0.1:4720',
      }),
    ).toBe('http://127.0.0.1:4720/');

    expect(
      resolvePublicWebsiteUrl({
        NODE_ENV: 'development',
      }),
    ).toBe('http://127.0.0.1:4720/');

    expect(
      resolvePublicWebsiteUrl({
        NODE_ENV: 'production',
        ERP_MODE: 'LOCAL_TEST',
      }),
    ).toBe('http://127.0.0.1:4720/');
  });

  it('uses a trusted configured HTTPS public website URL in production and rejects localhost', () => {
    expect(isLocalWebsiteRuntime({ NODE_ENV: 'production', ERP_MODE: 'PRODUCTION' })).toBe(false);
    expect(
      resolvePublicWebsiteUrl({
        NODE_ENV: 'production',
        ERP_MODE: 'PRODUCTION',
        ERP_PUBLIC_WEBSITE_URL: 'https://www.scott.edu.pk',
      }),
    ).toBe('https://www.scott.edu.pk/');

    expect(
      resolvePublicWebsiteUrl({
        NODE_ENV: 'production',
      }),
    ).toBeNull();

    expect(
      resolvePublicWebsiteUrl({
        NODE_ENV: 'production',
        ERP_MODE: 'PRODUCTION',
        ERP_PUBLIC_WEBSITE_URL: 'http://127.0.0.1:4720/',
      }),
    ).toBeNull();

    expect(
      resolvePublicWebsiteUrl({
        NODE_ENV: 'production',
        ERP_MODE: 'PRODUCTION',
        ERP_PUBLIC_WEBSITE_URL: 'https://localhost:4720/',
      }),
    ).toBeNull();

    expect(
      resolvePublicWebsiteUrl({
        NODE_ENV: 'production',
        ERP_MODE: 'PRODUCTION',
        ERP_PUBLIC_WEBSITE_URL: 'http://www.scott.edu.pk/',
      }),
    ).toBeNull();
  });

  it('rejects unsafe schemes, userinfo, paths, queries and fragments', () => {
    const credentials = new URL('https://www.scott.edu.pk/');
    credentials.username = 'synthetic-user';
    credentials.password = 'synthetic-unusable-value';
    for (const bad of [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'http://evil.example/',
      credentials.href,
      'https://www.scott.edu.pk/?next=https://evil.example',
      'https://www.scott.edu.pk/portal',
      'https://www.scott.edu.pk/#redirect',
      'https://0.0.0.0/',
    ]) {
      expect(normalizeTrustedWebsiteUrl(bad, { allowLocalHttp: true })).toBeNull();
      expect(normalizeTrustedWebsiteUrl(bad, { allowLocalHttp: false })).toBeNull();
    }
  });
});

describe('HeaderWebsiteLink and sign-in header placement', () => {
  it('renders an outlined Back to Website anchor with left-arrow icon in the sign-in header only', () => {
    navigation.pathname = '/sign-in';
    const html = renderToStaticMarkup(<HeaderWebsiteLink href="http://127.0.0.1:4720/" />);
    expect(html).toContain('Back to Website');
    expect(html).toContain('href="http://127.0.0.1:4720/"');
    expect(html).toContain('class="button secondary header-back-button"');
    expect(html.toLowerCase()).toContain('referrerpolicy="no-referrer"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('history.back');
  });

  it('does not render Back to Website on unrelated routes', () => {
    for (const path of ['/', '/dashboard', '/fees', '/registry', '/forgot-password']) {
      navigation.pathname = path;
      expect(renderToStaticMarkup(<HeaderWebsiteLink href="http://127.0.0.1:4720/" />)).toBe('');
    }
  });

  it('integrates inside Layout header alongside branding and badge without modifying unrelated pages', () => {
    navigation.pathname = '/sign-in';
    const signInHtml = renderToStaticMarkup(
      <Layout>
        <p>Sign-in panel</p>
      </Layout>,
    );
    expect(signInHtml).toContain('SCOTT');
    expect(signInHtml).toContain('Local synthetic demonstration');
    expect(signInHtml).toContain('Back to Website');
    expect(signInHtml).toContain('class="header-actions"');

    navigation.pathname = '/dashboard';
    const dashboardHtml = renderToStaticMarkup(
      <Layout>
        <p>Dashboard</p>
      </Layout>,
    );
    expect(dashboardHtml).toContain('Local synthetic demonstration');
    expect(dashboardHtml).not.toContain('Back to Website');
  });
});
