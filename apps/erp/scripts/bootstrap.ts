import dotenv from 'dotenv';
import { randomUUID } from 'node:crypto';
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import type { User, RoleAssignment, RoleDefinition } from '../src/server/identity/types';
dotenv.config({ path: '.env.local', quiet: true });
const { config } = await import('../src/server/config');
const { database, transaction, connection } = await import('../src/server/db');
const { hashPassword, opaqueToken } = await import('../src/server/identity/crypto');
const { emailSchema } = await import('../src/server/identity/auth');
const { SCHOOL } = await import('../src/server/identity/types');
const { audit } = await import('../src/server/platform');
try {
  if (config().ERP_MODE !== 'DEMO' || config().ERP_DATABASE_NAME !== 'scott_erp_demo')
    throw new Error('BOOTSTRAP_DEMO_ONLY');
  const db = await database();
  if (await db.collection('users').countDocuments({ schoolId: SCHOOL })) {
    console.log('ERP identity already initialized; no account or password overwritten.');
  } else {
    const email = emailSchema.parse(process.env.ERP_BOOTSTRAP_EMAIL ?? 'principal@demo.scott.test'),
      password = opaqueToken().slice(0, 32),
      id = randomUUID(),
      hash = await hashPassword(password);
    const role = await db.collection<RoleDefinition>('roles').findOne({ _id: 'Principal' });
    if (!role) throw new Error('RUN_IDENTITY_MIGRATION_FIRST');
    await transaction(async (store, tx) => {
      await store
        .collection<{ _id: string; createdAt: Date }>('bootstrapLocks')
        .insertOne({ _id: SCHOOL, createdAt: new Date() }, { session: tx });
      if (
        await store.collection<User>('users').countDocuments({ schoolId: SCHOOL }, { session: tx })
      )
        throw new Error('BOOTSTRAP_ALREADY_USED');
      await store.collection<User>('users').insertOne(
        {
          _id: id,
          schoolId: SCHOOL,
          email,
          displayName: 'Synthetic Demo Principal',
          passwordHash: hash,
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
          roleId: 'Principal',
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
          actorId: 'local-bootstrap-operator',
          action: 'identity.bootstrap',
          resourceId: id,
          requestId: randomUUID(),
          outcome: 'allowed',
        },
        tx,
      );
    });
    const folder = resolve('../../.local/erp');
    await mkdir(folder, { recursive: true });
    const target = resolve(folder, 'bootstrap-login.json');
    await writeFile(
      target,
      JSON.stringify(
        {
          email,
          password,
          origin: config().ERP_APP_ORIGIN,
          notice: 'Synthetic local account; MFA enrollment is mandatory before privileged access.',
        },
        null,
        2,
      ),
      { mode: 0o600, flag: 'wx' },
    );
    if (process.platform === 'win32') {
      const who = execFileSync('whoami', { encoding: 'utf8', windowsHide: true }).trim();
      execFileSync('icacls', [target, '/inheritance:r', '/grant:r', `${who}:F`], {
        stdio: 'ignore',
        windowsHide: true,
      });
    }
    console.log(
      'Synthetic principal created. Private credentials: .local/erp/bootstrap-login.json. MFA enrollment required; no bypass.',
    );
  }
} finally {
  await (await connection()).close();
}
