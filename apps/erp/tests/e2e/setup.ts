import { execFileSync } from 'node:child_process';
export default function setup() {
  execFileSync(
    process.execPath,
    ['--conditions=react-server', '--import', 'tsx', 'scripts/seed-identity-tests.ts'],
    { cwd: process.cwd(), stdio: 'pipe', windowsHide: true },
  );
}
