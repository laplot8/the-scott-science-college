import { readFile, mkdir, writeFile } from 'node:fs/promises';
import prettier from 'prettier';
import { resolve } from 'node:path';
const workflow = await readFile('.github/workflows/ci.yml', 'utf8');
const erpWorkflow = await readFile('.github/workflows/erp.yml', 'utf8');
for (const file of [
  '.github/workflows/ci.yml',
  '.github/workflows/erp.yml',
  'compose.yaml',
  'compose.staging.yaml',
])
  await prettier.__debug.parse(await readFile(file, 'utf8'), { parser: 'yaml' });
const checks = {
  erpVerificationOnly:
    [...erpWorkflow.matchAll(/uses:\s+([^\s#]+)/g)].every(([, action]) =>
      /@[a-f0-9]{40}$/.test(action),
    ) &&
    /contents: read/.test(erpWorkflow) &&
    /persist-credentials: false/.test(erpWorkflow) &&
    /pnpm erp:test:integration/.test(erpWorkflow) &&
    /pnpm erp:test:e2e/.test(erpWorkflow) &&
    !/write-all|contents: write|continue-on-error:\s*true|\b(deploy|publish):|vercel|kubectl|ssh-action|docker push/.test(
      erpWorkflow,
    ),
  pinnedActions: [...workflow.matchAll(/uses:\s+([^\s#]+)/g)].every(([, action]) =>
    /@[a-f0-9]{40}$/.test(action),
  ),
  leastPrivilege:
    /permissions:\s*\n\s+contents: read/.test(workflow) &&
    !/write-all|contents: write|pull-requests: write/.test(workflow),
  noCredentials: /persist-credentials: false/.test(workflow),
  frozenInstall: /pnpm install --frozen-lockfile/.test(workflow),
  noBypass: !/continue-on-error:\s*true|\|\|\s*true/.test(workflow),
  noDeployment: !/\b(deploy|publish):|vercel|kubectl|ssh-action|docker push/.test(workflow),
  boundedJobs: /timeout-minutes:/.test(workflow) && /cancel-in-progress: true/.test(workflow),
  newRegressionsRequired:
    /pnpm test:engineering/.test(workflow) && /pnpm test:shared-review/.test(workflow),
  criticalWorkflows:
    /pnpm test:redesign-workflows/.test(workflow) &&
    /pnpm test:quality/.test(workflow) &&
    /playwright.private-production.config.ts/.test(workflow),
  imageConsentRegression: /scripts\/verify-image-approval.ts/.test(workflow),
  safeArtifacts:
    /docs\/evidence\/engineering-02\/public\/\*\.png/.test(workflow) &&
    !/\.env|\.local\/\*|trace\.zip/.test(workflow),
};
const output = resolve(process.env.SCOTT_CI_EVIDENCE_DIR ?? 'docs/evidence/engineering-02');
await mkdir(output, { recursive: true });
await writeFile(
  resolve(output, 'ci-validation.json'),
  JSON.stringify(
    {
      checkedAt: new Date().toISOString(),
      yamlParsed: 4,
      checks,
      hostedExecution: false,
      dockerExecution: false,
    },
    null,
    2,
  ) + '\n',
);
if (Object.values(checks).some((v) => !v))
  throw new Error(
    `CI policy failed: ${Object.entries(checks)
      .filter(([, v]) => !v)
      .map(([k]) => k)
      .join(', ')}`,
  );
console.log(
  'Four YAML files parse; website and ERP verification-only workflows pass local policy review.',
);
