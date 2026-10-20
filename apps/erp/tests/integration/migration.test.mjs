import { afterAll, expect, it } from 'vitest';
import { database, connection } from '../../src/server/db.ts';
import { checkMigration } from '../../scripts/local.mjs';
afterAll(async () => {
  await (await connection()).close();
});
it('migration metadata is checksummed and mismatched descriptors are refused', async () => {
  const db = await database();
  const before = await db
    .collection('migrations')
    .find({ version: { $in: [1, 2] } })
    .sort({ version: 1 })
    .toArray();
  expect(before).toHaveLength(2);
  for (const row of before) expect(row.checksum).toMatch(/^[a-f0-9]{64}$/);
  await expect(checkMigration(db, 2, { unexpected: 'modified migration' })).rejects.toThrow(
    'MIGRATION_CHECKSUM_MISMATCH',
  );
  expect(
    await db
      .collection('migrations')
      .find({ version: { $in: [1, 2] } })
      .sort({ version: 1 })
      .toArray(),
  ).toEqual(before);
});
