import dotenv from 'dotenv';
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { z } from 'zod';
import type { User, RoleAssignment, RoleDefinition } from '../src/server/identity/types';

dotenv.config({ path: '.env.local', quiet: true });

const { database, transaction, connection } = await import('../src/server/db');
const { hashPassword } = await import('../src/server/identity/crypto');
const { emailSchema } = await import('../src/server/identity/auth');
const { SCHOOL } = await import('../src/server/identity/types');
const { audit } = await import('../src/server/platform');

const rl = createInterface({ input: stdin, output: stdout });

try {
  const emailInput = process.env.ERP_ADMIN_EMAIL ?? (await rl.question('Admin email: '));
  const email = emailSchema.parse(emailInput);

  const displayNameInput =
    process.env.ERP_ADMIN_NAME ?? (await rl.question('Display name: '));
  const displayName = z.string().min(2).max(80).parse(displayNameInput);

  const rolePrompt =
    process.env.ERP_ADMIN_ROLE ??
    (await rl.question('Initial role (Principal/Clerk/Teacher/Staff) [Principal]: '));
  const roleInput = rolePrompt || 'Principal';
  const roleId = z.enum(['Principal', 'Clerk', 'Teacher', 'Staff']).parse(roleInput);

  rl.close();

  // Password must be supplied through ERP_ADMIN_PASSWORD environment variable
  const password = z
    .string()
    .min(15)
    .max(128)
    .parse(process.env.ERP_ADMIN_PASSWORD);

  const db = await database();
  const existingUser = await db.collection<User>('users').findOne({ email: email.toLowerCase() });
  if (existingUser) {
    throw new Error('Account with this email already exists. No credential was modified.');
  }

  const role = await db.collection<RoleDefinition>('roles').findOne({ _id: roleId });
  if (!role) {
    throw new Error(`Role "${roleId}" not found in database. Run identity migration first.`);
  }

  const id = randomUUID();
  const passwordHash = await hashPassword(password);

  await transaction(async (store, tx) => {
    await store.collection<User>('users').insertOne(
      {
        _id: id,
        schoolId: SCHOOL,
        email: email.toLowerCase(),
        displayName,
        passwordHash,
        enabled: true,
        credentialVersion: 1,
        authorizationVersion: 1,
        fence: 0,
        failedLogins: 0,
        createdAt: new Date(),
      },
      { session: tx },
    );

    await store.collection<RoleAssignment>('roleAssignments').insertOne(
      {
        _id: randomUUID(),
        schoolId: SCHOOL,
        userId: id,
        roleId,
        grants: role.grants,
        enabled: true,
        validFrom: new Date(),
        validUntil: new Date('2100-01-01'),
      },
      { session: tx },
    );

    await audit(
      store,
      {
        actorId: 'admin-creation-operator',
        action: 'identity.create-admin',
        resourceId: id,
        requestId: randomUUID(),
        outcome: 'allowed',
      },
      tx,
    );
  });

  console.log(`[SUCCESS] Account "${email}" created with role "${roleId}". Credentials were not logged.`);
} catch (error) {
  console.error('[ERROR]', (error as Error).message);
  process.exitCode = 1;
} finally {
  try {
    rl.close();
  } catch {
    // ignore
  }
  const conn = await connection();
  await conn.close();
}
