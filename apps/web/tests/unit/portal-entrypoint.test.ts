import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { portalSignInUrl } from '@/lib/portal';

it('keeps the existing development status when no ERP origin is configured', () => {
  expect(portalSignInUrl(undefined)).toBeNull();
});
it('targets only the unchanged ERP local HTTPS sign-in route', () => {
  for (const port of [3443, 3444])
    expect(portalSignInUrl(`https://127.0.0.2:${port}`)).toBe(`https://127.0.0.2:${port}/sign-in`);
});
it('rejects arbitrary origins, unsafe protocols, credentials and appended paths', () => {
  const credentials = new URL('https://127.0.0.2:3444');
  credentials.username = 'synthetic-user';
  credentials.password = 'synthetic-unusable-value';
  for (const origin of [
    '',
    'https://portal.example.invalid',
    'http://127.0.0.2:3444',
    'https://127.0.0.1:3444',
    'https://127.0.0.2:4600',
    '//127.0.0.2:3444',
    'https://127.0.0.2:3444/',
    'https://127.0.0.2:3444/sign-in',
    'https://127.0.0.2:3444?next=https://example.invalid',
    'https://127.0.0.2:3444#fragment',
    ' https://127.0.0.2:3444',
    credentials.href,
    'javascript:alert(1)',
  ])
    expect(() => portalSignInUrl(origin)).toThrow('ERP_PORTAL_ORIGIN_INVALID');
});
it('keeps About and Faculty on ordinary public selectors without host-bound readers', () => {
  const about = readFileSync('src/app/(site)/about/page.tsx', 'utf8');
  const faculty = readFileSync('src/components/sections/public-directory.tsx', 'utf8');
  expect(about).toContain('getPublicAbout()');
  expect(about).toContain('data.profiles');
  expect(faculty).toContain('facultyHub(query)');
  for (const source of [about, faculty]) {
    expect(source).not.toMatch(/localPeople|local-people|localDisclosure|source-people-demo/);
  }
});
