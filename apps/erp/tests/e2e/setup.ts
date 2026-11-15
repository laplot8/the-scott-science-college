import { execFileSync } from 'node:child_process';
export default function setup() {
  execFileSync(
    process.execPath,
    ['node_modules/vitest/vitest.mjs', 'run', 'tests/e2e-seed.test.ts'],
    { cwd: process.cwd(), stdio: 'pipe', windowsHide: true },
  );
}
