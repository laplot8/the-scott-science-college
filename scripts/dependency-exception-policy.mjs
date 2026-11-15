export const exceptionDeadline = '2026-11-15T00:00:00Z';
// Owner approved the identical ERP development-tooling path on 20 October 2026.
const approvedPaths = new Set([
  'apps__web>eslint-config-next>@next/eslint-plugin-next>fast-glob>micromatch>braces',
  'apps__erp>eslint-config-next>@next/eslint-plugin-next>fast-glob>micromatch>braces',
]);
export function permittedDevelopmentException(advisory, now = Date.now()) {
  return (
    advisory.github_advisory_id === 'GHSA-vfj7-8cjw-p6xm' &&
    advisory.module_name === 'braces' &&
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
