import { spawnSync } from 'node:child_process';
// Each shard runs the ordinary guarded global fixture setup/teardown. No runtime
// rate-limit setting is changed, and each test keeps real sign-in and CSRF checks.
if (!process.env.npm_execpath) throw Error('RUN_WITH_PNPM_REQUIRED');
for (const shard of [1, 2]) {
  console.log(`ERP browser acceptance batch ${shard}/2 (fresh synthetic fixture identities).`);
  const result = spawnSync(
    process.execPath,
    [process.env.npm_execpath, 'exec', 'playwright', 'test', `--shard=${shard}/2`],
    { cwd: process.cwd(), env: process.env, stdio: 'inherit', windowsHide: true },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
