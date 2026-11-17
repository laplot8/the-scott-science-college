export const exceptionDeadline = '2026-11-15T00:00:00Z';
export const picomatchExceptionDeadline = '2026-12-17T00:00:00Z';
// Owner approved the identical ERP development-tooling path on 20 October 2026.
const approvedPaths = new Set([
  'apps__web>eslint-config-next>@next/eslint-plugin-next>fast-glob>micromatch>braces',
  'apps__erp>eslint-config-next>@next/eslint-plugin-next>fast-glob>micromatch>braces',
]);
const approvedPicomatchPrefixes = [
  'apps__web>eslint-config-next>',
  'apps__erp>eslint-config-next>',
  'apps__web>vitest>',
  'apps__erp>vitest>',
];
const approvedPicomatchVersions = new Set(['2.3.2', '4.0.7']);
export function exceptionExpiryFor(advisory) {
  if (advisory.github_advisory_id === 'GHSA-fc5q-39xc-vjpf') return picomatchExceptionDeadline;
  return exceptionDeadline;
}
export function permittedDevelopmentException(advisory, now = Date.now()) {
  if (advisory.github_advisory_id === 'GHSA-vfj7-8cjw-p6xm' && advisory.module_name === 'braces') {
    return (
      now < Date.parse(exceptionDeadline) &&
      !advisory.patched_versions &&
      Array.isArray(advisory.findings) &&
      advisory.findings.length > 0 &&
      advisory.findings.every(
        (f) =>
          f.version === '3.0.3' &&
          f.dev === true &&
          Array.isArray(f.paths) &&
          f.paths.length > 0 &&
          f.paths.every((path) => approvedPaths.has(path)),
      )
    );
  }
  if (
    advisory.github_advisory_id === 'GHSA-fc5q-39xc-vjpf' &&
    advisory.module_name === 'picomatch'
  ) {
    return (
      now < Date.parse(picomatchExceptionDeadline) &&
      !advisory.patched_versions &&
      Array.isArray(advisory.findings) &&
      advisory.findings.length > 0 &&
      advisory.findings.every(
        (f) =>
          approvedPicomatchVersions.has(f.version) &&
          f.dev === true &&
          Array.isArray(f.paths) &&
          f.paths.length > 0 &&
          f.paths.every(
            (path) =>
              path.endsWith('>picomatch') &&
              approvedPicomatchPrefixes.some((prefix) => path.startsWith(prefix)),
          ),
      )
    );
  }
  return false;
}
