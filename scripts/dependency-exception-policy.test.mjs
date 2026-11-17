import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  exceptionDeadline,
  picomatchExceptionDeadline,
  permittedDevelopmentException,
} from './dependency-exception-policy.mjs';
const now = Date.parse('2026-10-20T00:00:00Z');
const finding = {
  version: '3.0.3',
  dev: true,
  paths: [
    'apps__web>eslint-config-next>@next/eslint-plugin-next>fast-glob>micromatch>braces',
    'apps__erp>eslint-config-next>@next/eslint-plugin-next>fast-glob>micromatch>braces',
  ],
};
const advisory = {
  github_advisory_id: 'GHSA-vfj7-8cjw-p6xm',
  module_name: 'braces',
  patched_versions: null,
  findings: [finding],
};
test('only the owner-approved website and ERP development paths are accepted', () =>
  assert.equal(permittedDevelopmentException(advisory, now), true));
for (const [label, patch] of [
  ['runtime', { findings: [{ ...finding, dev: false }] }],
  ['other version', { findings: [{ ...finding, version: '3.0.2' }] }],
  ['unknown path', { findings: [{ ...finding, paths: ['other>braces'] }] }],
  ['patched release', { patched_versions: '3.0.4' }],
  ['different advisory', { github_advisory_id: 'GHSA-other' }],
  ['empty findings', { findings: [] }],
  ['empty paths', { findings: [{ ...finding, paths: [] }] }],
])
  test(`rejects ${label}`, () =>
    assert.equal(permittedDevelopmentException({ ...advisory, ...patch }, now), false));
test('expiry remains enforced', () =>
  assert.equal(permittedDevelopmentException(advisory, Date.parse(exceptionDeadline)), false));

const picomatchNow = Date.parse('2026-11-17T00:00:00Z');
const picomatchFinding = {
  version: '4.0.7',
  dev: true,
  paths: [
    'apps__web>eslint-config-next>typescript-eslint>@typescript-eslint/typescript-estree>tinyglobby>picomatch',
    'apps__erp>vitest>vite>picomatch',
  ],
};
const picomatchAdvisory = {
  github_advisory_id: 'GHSA-fc5q-39xc-vjpf',
  module_name: 'picomatch',
  patched_versions: null,
  findings: [
    {
      version: '2.3.2',
      dev: true,
      paths: [
        'apps__web>eslint-config-next>@next/eslint-plugin-next>fast-glob>micromatch>picomatch',
        'apps__erp>eslint-config-next>@next/eslint-plugin-next>fast-glob>micromatch>picomatch',
      ],
    },
    picomatchFinding,
  ],
};
test('unpatched dev-only picomatch lint/test paths are temporarily accepted', () =>
  assert.equal(permittedDevelopmentException(picomatchAdvisory, picomatchNow), true));
for (const [label, patch] of [
  ['picomatch runtime', { findings: [{ ...picomatchFinding, dev: false }] }],
  ['picomatch other version', { findings: [{ ...picomatchFinding, version: '4.0.6' }] }],
  [
    'picomatch unknown path',
    { findings: [{ ...picomatchFinding, paths: ['apps__web>next>picomatch'] }] },
  ],
  ['picomatch patched release', { patched_versions: '>=4.0.8' }],
  ['picomatch empty paths', { findings: [{ ...picomatchFinding, paths: [] }] }],
])
  test(`rejects ${label}`, () =>
    assert.equal(
      permittedDevelopmentException({ ...picomatchAdvisory, ...patch }, picomatchNow),
      false,
    ));
test('picomatch expiry remains enforced', () =>
  assert.equal(
    permittedDevelopmentException(picomatchAdvisory, Date.parse(picomatchExceptionDeadline)),
    false,
  ));
