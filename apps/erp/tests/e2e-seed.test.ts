import { test } from 'vitest';

test('prepare the guarded authenticated browser fixtures', async () => {
  await import('../scripts/seed-identity-tests');
}, 120_000);
