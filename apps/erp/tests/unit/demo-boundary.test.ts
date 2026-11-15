import { it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
for (const confirmation of ['', 'synthetic-demo-v1'])
  it(`refuses demo seeding in LOCAL_TEST even with ${confirmation ? 'the demo confirmation' : 'no confirmation'}`, () => {
    const r = spawnSync(
      process.execPath,
      [
        '--conditions=react-server',
        '--import',
        'tsx',
        'scripts/seed-demo.ts',
        '--synthetic-demo-only',
      ],
      {
        cwd: process.cwd(),
        windowsHide: true,
        timeout: 15000,
        encoding: 'utf8',
        env: { ...process.env, ERP_DEMO_SEED_CONFIRM: confirmation },
      },
    );
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('EXPLICIT_SYNTHETIC_DEMO_CONFIRMATION_REQUIRED');
    expect(r.stdout).not.toContain('SyntheticDemoCreated');
    expect(r.stderr).not.toMatch(/password|mongodb:|PRIVATE KEY/);
  });
