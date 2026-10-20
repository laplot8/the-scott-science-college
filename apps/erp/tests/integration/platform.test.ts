import { afterAll, expect, it } from 'vitest';
import { connection, database, readiness, transaction } from '@/server/db';
afterAll(async () => {
  await (await connection()).close();
});
it('proves replica set transaction readiness and rollback', async () => {
  await readiness();
  const db = await database();
  expect(await db.collection('healthProbes').countDocuments()).toBe(0);
});
it('rolls back coupled audit and business writes on error', async () => {
  const id = crypto.randomUUID();
  await expect(
    transaction(async (db, session) => {
      await db.collection('healthProbes').insertOne({ id }, { session });
      await db.collection('auditEvents').insertOne({ eventId: id }, { session });
      throw new Error('FAULT');
    }),
  ).rejects.toThrow('FAULT');
  const db = await database();
  expect(await db.collection('auditEvents').countDocuments({ eventId: id })).toBe(0);
  expect(await db.collection('healthProbes').countDocuments({ id })).toBe(0);
});
it('runtime cannot modify audit history or access website data', async () => {
  const db = await database();
  await expect(db.collection('auditEvents').deleteMany({})).rejects.toMatchObject({ code: 13 });
  await expect(
    (await connection()).getClient().db('scott_local').collection('editorialusers').findOne(),
  ).rejects.toMatchObject({ code: 13 });
});
