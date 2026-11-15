import 'server-only';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import mongoose from 'mongoose';
import { z } from 'zod';
import { config } from '@/server/config';
import { database } from '@/server/db';
import { login, verifyMfa } from '@/server/identity/auth';
import { totp } from '@/server/identity/crypto';
import { ownerFinanceActions } from '@/server/identity/finance-access';
import { SCHOOL, type User } from '@/server/identity/types';
import { guardTestDatabase, makeIdentity } from './fixtures';

type OwnerPermission = (typeof ownerFinanceActions)[number];
async function withTestFinanceOperator<T>(work: (db: mongoose.mongo.Db) => Promise<T>) {
  await guardTestDatabase();
  const c = config();
  const state = z
    .object({
      databases: z.record(
        z.string(),
        z.object({
          migrator: z.object({ username: z.literal('erp_migrator'), password: z.string().min(1) }),
        }),
      ),
    })
    .parse(
      JSON.parse(
        await readFile(
          resolve(import.meta.dirname, '../../../.local/erp/infrastructure.json'),
          'utf8',
        ),
      ),
    );
  const { username, password } = state.databases[c.ERP_DATABASE_NAME].migrator;
  const url = new URL(c.ERP_MONGODB_URI);
  url.username = username;
  url.password = password;
  const client = await new mongoose.mongo.MongoClient(url.href).connect();
  try {
    return await work(client.db(c.ERP_DATABASE_NAME));
  } finally {
    await client.close();
  }
}

export async function bindTestFinanceOwner(
  userId: string,
  permissions: readonly OwnerPermission[],
) {
  await guardTestDatabase();
  const user = await (await database()).collection<User>('users').findOne({
    _id: userId,
    schoolId: SCHOOL,
  });
  if (!user) throw new Error('TEST_OWNER_FIXTURE_MISSING');
  await withTestFinanceOperator(async (db) => {
    await db
      .collection<{ _id: string; [key: string]: unknown }>('financeOwnerAssignments')
      .replaceOne(
        { _id: userId },
        {
          _id: userId,
          schoolId: SCHOOL,
          kind: 'OwnerFinance',
          enabled: true,
          permissions: [...permissions],
          credentialVersion: user.credentialVersion,
          authorizationVersion: user.authorizationVersion,
          validFrom: new Date(),
          validUntil: new Date(Date.now() + 60 * 60 * 1000),
        },
        { upsert: true },
      );
  });
}

export async function revokeTestFinanceOwner(userId: string) {
  await withTestFinanceOperator(async (db) => {
    await db
      .collection<{ _id: string }>('financeOwnerAssignments')
      .updateOne({ _id: userId, schoolId: SCHOOL }, { $set: { enabled: false } });
  });
}

export async function makeFinanceOwner(permissions: readonly OwnerPermission[]) {
  const identity = await makeIdentity('Clerk', { mfa: true });
  await bindTestFinanceOwner(identity.id, permissions);
  return identity;
}

export async function signedFinanceOwner(
  permissions: readonly OwnerPermission[] = ownerFinanceActions,
) {
  const identity = await makeFinanceOwner(permissions);
  let session = await login(identity.email, identity.password, randomUUID());
  if (identity.secret) {
    session = await verifyMfa(session.context, totp(identity.secret), randomUUID());
  }
  return { ...identity, ...session };
}
