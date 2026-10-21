import 'server-only';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { database } from '@/server/db';
import { config } from '@/server/config';
import {
  digest,
  encrypt,
  hashPassword,
  newMfaSecret,
  opaqueToken,
  totp,
} from '@/server/identity/crypto';
import { login, verifyMfa } from '@/server/identity/auth';
import {
  SCHOOL,
  type RoleName,
  type User,
  type RoleDefinition,
  type RoleAssignment,
  type Resource,
  type ScopeAssignment,
} from '@/server/identity/types';
let hashPromise: Promise<string> | undefined;
const commonPassword = opaqueToken().slice(0, 32);
export async function guardTestDatabase() {
  const c = config();
  if (c.ERP_MODE !== 'LOCAL_TEST' || !/^scott_erp_test_(identity|e2e)$/.test(c.ERP_DATABASE_NAME))
    throw new Error('TEST_DATABASE_REQUIRED');
}
// Independent synthetic integration batches share retained domain data, but not a global
// transient sign-in budget. Per-account attempts/lockouts and all real auth checks remain.
export async function beginIdentityFixtureBatch() {
  await guardTestDatabase();
  const c = config();
  if (c.ERP_DATABASE_NAME !== 'scott_erp_test_identity')
    throw Error('INTEGRATION_DATABASE_REQUIRED');
  const window = Math.floor(Date.now() / 900000),
    id = createHash('sha256').update(`login:global:${window}`).digest('hex');
  await (await database()).collection<{ _id: string }>('rateLimits').deleteOne({ _id: id });
}
export async function makeIdentity(
  role: RoleName,
  options: { mfa?: boolean; actions?: string[]; roles?: RoleName[] } = {},
) {
  await guardTestDatabase();
  const db = await database(),
    id = randomUUID(),
    email = `test-${id}@synthetic.test`,
    password = commonPassword;
  hashPromise ??= hashPassword(password);
  const secret = options.mfa ? newMfaSecret() : undefined,
    recovery = opaqueToken().slice(0, 24).toUpperCase();
  await db.collection<User>('users').insertOne({
    _id: id,
    schoolId: SCHOOL,
    email,
    displayName: `Synthetic ${role}`,
    passwordHash: await hashPromise,
    enabled: true,
    credentialVersion: 1,
    authorizationVersion: 1,
    fence: 0,
    failedLogins: 0,
    createdAt: new Date(),
    ...(secret
      ? {
          mfaEncrypted: encrypt(secret),
          mfaCounter: -1,
          recoveryHashes: [digest(`recovery:${recovery}`)],
        }
      : {}),
  });
  for (const name of options.roles ?? [role]) {
    const definition = await db.collection<RoleDefinition>('roles').findOne({ _id: name });
    if (!definition) throw new Error('ROLE_MIGRATION_MISSING');
    await db.collection<RoleAssignment>('roleAssignments').insertOne({
      _id: randomUUID(),
      schoolId: SCHOOL,
      userId: id,
      roleId: name,
      grants: definition.grants.filter(
        (g) => !options.actions || options.actions.includes(g.action),
      ),
      enabled: true,
      validFrom: new Date('2000-01-01'),
      validUntil: new Date('2100-01-01'),
    });
  }
  return { id, email, password, secret, recovery };
}
export async function signedIdentity(
  role: RoleName,
  options: { actions?: string[]; roles?: RoleName[] } = {},
) {
  const f = await makeIdentity(role, { ...options, mfa: role === 'Principal' || role === 'Clerk' });
  let result = await login(f.email, f.password, randomUUID());
  if (f.secret) result = await verifyMfa(result.context, totp(f.secret), randomUUID());
  return { ...f, ...result };
}
export async function scopeFor(userId: string, sectionId = 'section-a', subjectId = 'subject-a') {
  const db = await database();
  const scope: ScopeAssignment = {
    _id: randomUUID(),
    schoolId: SCHOOL,
    userId,
    sectionId,
    subjectId,
    validFrom: '2000-01-01',
    validUntil: '2100-01-01',
    revoked: false,
  };
  await db.collection<ScopeAssignment>('scopeAssignments').insertOne(scope);
  return scope;
}
export async function protectedFile(ownerId: string, extra: Partial<Resource> = {}) {
  const db = await database();
  const objectKey = randomBytes(24).toString('hex'),
    id = randomUUID();
  const folder = resolve(config().ERP_FILE_ROOT);
  await mkdir(folder, { recursive: true });
  await writeFile(resolve(folder, objectKey), 'Synthetic private authorization fixture only.', {
    mode: 0o600,
  });
  const resource: Resource = {
    _id: id,
    schoolId: SCHOOL,
    ownerId,
    classification: 'basic',
    objectKey,
    kind: 'file',
    ...extra,
  };
  await db.collection<Resource>('protectedResources').insertOne(resource);
  return resource;
}
