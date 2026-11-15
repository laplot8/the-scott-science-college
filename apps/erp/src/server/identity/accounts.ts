import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { readFile, realpath } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { database, transaction } from '../db';
import { config } from '../config';
import { AppError } from '../http';
import { audit } from '../platform';
import { actor, authorize, idSchema } from './policy';
import { delegatesFinancialScope, isPrincipal } from './finance-access';
import { emailSchema, passwordSchema } from './auth';
import { hashPassword } from './crypto';
import {
  SCHOOL,
  actions,
  roleNames,
  type Context,
  type Resource,
  type RoleAssignment,
  type RoleDefinition,
  type RoleName,
  type User,
} from './types';
export const roleInput = z
  .object({ role: z.enum(roleNames), actions: z.array(z.enum(actions)).min(1).optional() })
  .strict();
export const createInput = z
  .object({
    email: emailSchema,
    displayName: z.string().trim().min(2).max(80),
    password: passwordSchema,
    roles: z.array(roleInput).min(1).max(5),
  })
  .strict();
export const updateInput = z
  .object({
    expectedVersion: z.number().int().nonnegative(),
    enabled: z.boolean().optional(),
    roles: z.array(roleInput).min(1).max(5).optional(),
  })
  .strict()
  .refine((v) => v.enabled !== undefined || v.roles !== undefined);
async function assignmentsFor(
  db: Awaited<ReturnType<typeof database>>,
  userId: string,
  roles: { role: RoleName; actions?: string[] }[],
) {
  if (new Set(roles.map((r) => r.role)).size !== roles.length)
    throw new AppError('DUPLICATE_ROLE', 400);
  const definitions = await db
    .collection<RoleDefinition>('roles')
    .find({ _id: { $in: roles.map((r) => r.role) }, enabled: true })
    .toArray();
  return roles.map((input) => {
    const role = definitions.find((r) => r._id === input.role);
    if (!role || input.actions?.some((a) => !role.grants.some((g) => g.action === a)))
      throw new AppError('INVALID_GRANT', 400);
    return {
      _id: randomUUID(),
      schoolId: SCHOOL,
      userId,
      roleId: input.role,
      grants: role.grants.filter((g) => !input.actions || input.actions.includes(g.action)),
      enabled: true,
      validFrom: new Date(),
      validUntil: new Date('2100-01-01T00:00:00Z'),
    } satisfies RoleAssignment;
  });
}

function requireIndependentFinanceGrants(
  current: Awaited<ReturnType<typeof actor>>,
  assignments: RoleAssignment[],
) {
  if (isPrincipal(current.assignments) && delegatesFinancialScope(assignments))
    throw new AppError(
      'INDEPENDENT_FINANCE_GRANT_REQUIRED',
      403,
      'Office finance access requires an independently authorized assignment.',
    );
}

export async function createAccount(
  context: Context,
  input: z.infer<typeof createInput>,
  requestId: string,
) {
  input = createInput.parse(input);
  const db = await database();
  await authorize(context, 'identity.manage', { _id: SCHOOL, schoolId: SCHOOL });
  const hash = await hashPassword(input.password);
  const id = randomUUID();
  const roles = await assignmentsFor(db, id, input.roles);
  await transaction(async (store, tx) => {
    const current = await authorize(
      context,
      'identity.manage',
      { _id: SCHOOL, schoolId: SCHOOL },
      { db: store, tx, fence: true },
    );
    requireIndependentFinanceGrants(current, roles);
    await store.collection<User>('users').insertOne(
      {
        _id: id,
        schoolId: SCHOOL,
        email: input.email,
        displayName: input.displayName,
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
    await store.collection<RoleAssignment>('roleAssignments').insertMany(roles, { session: tx });
    await audit(
      store,
      {
        actorId: (await actor(context, store, tx)).user._id,
        action: 'identity.account.created',
        resourceId: id,
        requestId,
        outcome: 'allowed',
      },
      tx,
    );
  });
  return { id };
}
export async function updateAccount(
  context: Context,
  id: string,
  input: z.infer<typeof updateInput>,
  requestId: string,
) {
  input = updateInput.parse(input);
  idSchema.parse(id);
  const db = await database();
  const a = await authorize(context, 'roles.manage', { _id: id, schoolId: SCHOOL });
  if (a.user._id === id)
    throw new AppError(
      'SELF_GOVERNANCE_DENIED',
      403,
      'Another authorized account must change your privileges or status.',
    );
  const roles = input.roles ? await assignmentsFor(db, id, input.roles) : undefined;
  await transaction(async (store, tx) => {
    const current = await authorize(
      context,
      'roles.manage',
      { _id: id, schoolId: SCHOOL },
      { db: store, tx, fence: true },
    );
    if (roles) requireIndependentFinanceGrants(current, roles);
    const result = await store.collection<User>('users').updateOne(
      { _id: id, schoolId: SCHOOL, authorizationVersion: input.expectedVersion },
      {
        $set: { ...(input.enabled !== undefined ? { enabled: input.enabled } : {}) },
        $inc: { authorizationVersion: 1, fence: 1 },
      },
      { session: tx },
    );
    if (!result.modifiedCount)
      throw new AppError('VERSION_CONFLICT', 409, 'The account changed. Reload before saving.');
    if (roles) {
      await store
        .collection<RoleAssignment>('roleAssignments')
        .updateMany(
          { userId: id, schoolId: SCHOOL, enabled: true },
          { $set: { enabled: false } },
          { session: tx },
        );
      await store.collection<RoleAssignment>('roleAssignments').insertMany(roles, { session: tx });
    }
    await store.collection('sessions').deleteMany({ userId: id }, { session: tx });
    await audit(
      store,
      {
        actorId: a.user._id,
        action: 'identity.account.governed',
        resourceId: id,
        requestId,
        outcome: 'allowed',
      },
      tx,
    );
  });
}
export async function listAccounts(context: Context) {
  const db = await database();
  await authorize(context, 'identity.manage', { _id: SCHOOL, schoolId: SCHOOL });
  const rows = await db
    .collection<User>('users')
    .find(
      { schoolId: SCHOOL },
      { projection: { _id: 1, email: 1, displayName: 1, enabled: 1, authorizationVersion: 1 } },
    )
    .sort({ createdAt: -1 })
    .limit(50)
    .toArray();
  return rows.map((r) => ({
    id: r._id,
    email: r.email,
    displayName: r.displayName,
    enabled: r.enabled,
    version: r.authorizationVersion,
  }));
}
export async function readAccount(context: Context, id: string) {
  idSchema.parse(id);
  const db = await database();
  const current = await actor(context);
  await authorize(context, 'profile.read', { _id: id, schoolId: SCHOOL, ownerId: id });
  const user = await db
    .collection<User>('users')
    .findOne({ _id: id, schoolId: SCHOOL }, { projection: { _id: 1, displayName: 1, email: 1 } });
  if (!user) throw new AppError('NOT_FOUND', 404);
  return {
    id: user._id,
    displayName: user.displayName,
    ...(current.user._id === id ? { email: user.email } : {}),
  };
}
export async function readProtected(context: Context, id: string, requestId: string) {
  if (!idSchema.safeParse(id).success) throw new AppError('NOT_FOUND', 404);
  const db = await database();
  const resource = await db
    .collection<Resource>('protectedResources')
    .findOne({ _id: id, schoolId: SCHOOL });
  if (!resource) throw new AppError('NOT_FOUND', 404);
  async function guard(resource: Resource) {
    try {
      const current = await authorize(context, 'resource.read', resource, { requestId });
      // Legacy opaque files have no domain source or purpose to verify.
      // Principal downloads must use the typed academic or attachment routes.
      if (isPrincipal(current.assignments)) throw new AppError('NOT_FOUND', 404);
      if (resource.kind === 'report')
        await authorize(context, 'report.read', resource, { requestId });
      if (resource.classification && resource.classification !== 'basic')
        await authorize(
          context,
          resource.classification === 'payroll'
            ? 'payroll.read'
            : resource.classification === 'guardian'
              ? 'guardian.read'
              : 'support.read',
          resource,
          { requestId },
        );
    } catch (error) {
      if (error instanceof AppError && error.status === 403) throw new AppError('NOT_FOUND', 404);
      throw error;
    }
  }
  await guard(resource);
  if (!resource.objectKey || !/^[a-f0-9]{48}$/.test(resource.objectKey))
    throw new AppError('NOT_FOUND', 404);
  // The root and opaque key are server-controlled, never taken from a URL/path supplied by a client.
  // Runtime private files must never be bundled or included in deployment traces.
  config();
  const root = await realpath(
    /* turbopackIgnore: true */ resolve(
      /* turbopackIgnore: true */ process.cwd(),
      '.local/private-files',
    ),
  );
  const target = await realpath(
    /* turbopackIgnore: true */ resolve(/* turbopackIgnore: true */ root, resource.objectKey),
  );
  if (!target.startsWith(root + sep)) throw new AppError('NOT_FOUND', 404);
  const bytes = await readFile(/* turbopackIgnore: true */ target);
  if (bytes.byteLength > 1024 * 1024) throw new AppError('FILE_TOO_LARGE', 413);
  const latest = await db
    .collection<Resource>('protectedResources')
    .findOne({ _id: id, schoolId: SCHOOL });
  if (!latest || latest.objectKey !== resource.objectKey) throw new AppError('NOT_FOUND', 404);
  await guard(latest);
  const a = await actor(context);
  await audit(db, {
    actorId: a.user._id,
    action: 'private.file.read',
    resourceId: id,
    requestId,
    outcome: 'allowed',
  });
  return bytes;
}
