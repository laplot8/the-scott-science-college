# Dependency gate decision — existing development-only advisory

20 October 2026. **Owner approved the exact ERP path extension** in response to the review question. Existing expiry and all runtime/other-finding restrictions remain enforced.

The fresh workspace audit reports one high-severity advisory, [GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm) in braces3.0.3, with no patched version listed. It is present only in development lint tooling through eslint-config-next -> @next/eslint-plugin-next -> fast-glob -> micromatch -> braces. The ERP reuses exactly the website's locked package snapshots; no new transitive version was installed.

The repository's prior gate permitted this advisory only on the exact website path, only when dev=true/no patched version, and only before15 November2026. The new ERP importer added a second finding path, so the gate correctly failed before approval. This is an acknowledged dependency limitation, not a claim of a fixed advisory.

Implemented after explicit approval: retain the same advisory, exact version3.0.3, development-only classification, no-patch condition and existing expiry, and allow exactly these two paths:

```text
apps__web>eslint-config-next>@next/eslint-plugin-next>fast-glob>micromatch>braces
apps__erp>eslint-config-next>@next/eslint-plugin-next>fast-glob>micromatch>braces
```

Nine policy regression checks pass, rejecting runtime findings, any other path/advisory/version, any patched release, empty findings/paths and expiry. The fresh gate reports one triaged exception and zero blocked findings; a separate runtime audit reports zero advisories. No severity category or runtime finding is exempted. Remove the exception once an upstream fix is available. Repository-owned lint patterns are the relevant local exposure; do not permit untrusted glob patterns in lint automation. Deployment remains unauthorized.

The unchanged hard expiry is `2026-11-15T00:00:00Z`. An upstream fix or separately reviewed lint-tool replacement is still needed before expiry. Owner approval of this tooling exception does not approve institutional policy or production release.
