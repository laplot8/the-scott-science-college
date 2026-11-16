import 'server-only';
import { z } from 'zod';
import type { mongo } from 'mongoose';
import { database } from '../db';
import { AppError } from '../http';
import { audit } from '../platform';
import {
  effectiveFinanceAssignments,
  isPrincipal,
  ownerFinanceAction,
  ownerFinanceAssignment,
} from './finance-access';
import {
  SCHOOL,
  type Action,
  type Context,
  type Actor,
  type Resource,
  type RoleAssignment,
  type RoleDefinition,
  type ScopeAssignment,
  type Session,
  type User,
  type Tx,
} from './types';
export const idSchema = z.uuid();
export function localDate() {
  if (
    process.env.ERP_MODE === 'LOCAL_TEST' &&
    process.env.ERP_SCENARIO_DATE &&
    /^\d{4}-\d{2}-\d{2}$/.test(process.env.ERP_SCENARIO_DATE)
  ) {
    return process.env.ERP_SCENARIO_DATE;
  }
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
export async function actor(
  context: Context,
  db?: mongo.Db,
  tx?: Tx,
  touch = false,
): Promise<Actor> {
  const store = db ?? (await database()),
    now = new Date();
  const session = await store.collection<Session>('sessions').findOne(
    {
      _id: context.tokenHash,
      schoolId: SCHOOL,
      expiresAt: { $gt: now },
      idleExpiresAt: { $gt: now },
    },
    { session: tx },
  );
  if (!session) throw new AppError('UNAUTHORIZED', 401, 'Sign in to the ERP.');
  const user = await store.collection<User>('users').findOne(
    {
      _id: session.userId,
      schoolId: SCHOOL,
      enabled: true,
      credentialVersion: session.credentialVersion,
      authorizationVersion: session.authorizationVersion,
    },
    { session: tx },
  );
  if (!user) throw new AppError('UNAUTHORIZED', 401, 'Your session has ended. Sign in again.');
  const definitions = await store
    .collection<RoleDefinition>('roles')
    .find({ enabled: true }, { session: tx })
    .toArray();
  const storedAssignments = await store
    .collection<RoleAssignment>('roleAssignments')
    .find(
      {
        userId: user._id,
        schoolId: SCHOOL,
        enabled: true,
        validFrom: { $lte: now },
        validUntil: { $gt: now },
        roleId: { $in: definitions.map((r) => r._id) },
      },
      { session: tx },
    )
    .toArray();
  const assignments = effectiveFinanceAssignments(storedAssignments);
  if (!assignments.length)
    throw new AppError('UNAUTHORIZED', 401, 'Your account has no active role.');
  const privileged = assignments.some(
    (a) =>
      a.roleId === 'Principal' ||
      a.roleId === 'Clerk' ||
      a.grants.some((g) =>
        [
          'identity.manage',
          'roles.manage',
          'finance.approve',
          'payroll.review',
          'expense.review',
        ].includes(g.action),
      ),
  );
  const needsMfa =
    (privileged && !user.mfaEncrypted) || (!!user.mfaEncrypted && !session.mfaVerifiedAt);
  if (touch) {
    session.idleExpiresAt = new Date(
      Math.min(session.expiresAt.getTime(), now.getTime() + 30 * 60 * 1000),
    );
    await store.collection<Session>('sessions').updateOne(
      { _id: session._id, idleExpiresAt: { $gt: now } },
      {
        $set: {
          idleExpiresAt: new Date(
            Math.min(session.expiresAt.getTime(), now.getTime() + 30 * 60 * 1000),
          ),
        },
      },
      { session: tx },
    );
  }
  return { user, session, assignments, privileged, needsMfa };
}
export async function authorize(
  context: Context,
  action: Action,
  resource: Resource,
  options: { db?: mongo.Db; tx?: Tx; fence?: boolean; requestId?: string } = {},
): Promise<Actor> {
  const db = options.db ?? (await database());
  const a = await actor(context, db, options.tx);
  const deny = async (code: string, message: string): Promise<never> => {
    await audit(db, {
      actorId: a.user._id,
      action,
      resourceId: resource._id,
      requestId: options.requestId ?? crypto.randomUUID(),
      outcome: 'denied',
    });
    throw new AppError(code, 403, message);
  };
  let allowed = false;
  if (resource.schoolId !== SCHOOL || a.needsMfa)
    await deny(
      'FORBIDDEN',
      a.needsMfa ? 'Complete multi-factor verification first.' : 'Access denied.',
    );
  if (action === 'finance.approve' && !resource.proposerId)
    await deny('APPROVAL_CONTEXT_REQUIRED', 'The verified proposal owner is required.');
  if (action === 'finance.approve' && resource.proposerId === a.user._id)
    await deny('SELF_APPROVAL_DENIED', 'A different authorized person must approve.');
  if (
    [
      'identity.manage',
      'roles.manage',
      'finance.approve',
      'payroll.review',
      'expense.review',
      'replacement.manage',
      'replacement.verify',
      'registry.manage',
      'registry.guardian',
      'schedule.manage',
      'schedule.publish',
      'attendance.correct.review',
      'attendance.employee.verify',
      'attendance.policy',
      'learning.policy',
      'notice.review',
      'ticket.configure',
      'communication.dispatch',
      'assessment.review',
      'assessment.policy',
      'leave.review',
      'report.release',
    ].includes(action) &&
    a.privileged &&
    (!a.session.mfaVerifiedAt || Date.now() - a.session.mfaVerifiedAt.getTime() > 15 * 60 * 1000)
  )
    await deny('MFA_REQUIRED', 'Verify your authenticator again for this action.');
  const field = resource.classification ?? 'basic';
  const date = resource.effectiveDate ?? localDate();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new AppError('INVALID_DATE', 400);
  for (const grant of a.assignments.flatMap((r) => r.grants)) {
    if (grant.action !== action || !grant.fields.includes(field)) continue;
    if (grant.scope === 'own' && resource.ownerId === a.user._id) allowed = true;
    if (grant.scope === 'office' || grant.scope === 'school') allowed = true;
    if (grant.scope === 'assigned' && resource.sectionId && resource.subjectId) {
      const scope = await db.collection<ScopeAssignment>('scopeAssignments').findOne(
        {
          schoolId: SCHOOL,
          userId: a.user._id,
          sectionId: resource.sectionId,
          subjectId: resource.subjectId,
          validFrom: { $lte: date },
          validUntil: { $gt: date },
          revoked: false,
        },
        { session: options.tx },
      );
      if (scope) allowed = true;
    }
  }
  if (field === 'support' && !resource.participants?.includes(a.user._id)) allowed = false;
  if (
    !allowed &&
    ownerFinanceAction(action) &&
    field === (action === 'payroll.review' ? 'payroll' : 'basic')
  ) {
    const owner = await ownerFinanceAssignment(db, a, options.tx);
    if (owner?.permissions.includes(action)) {
      const verifiedAt = a.session.mfaVerifiedAt;
      if (
        !a.user.mfaEncrypted ||
        !verifiedAt ||
        verifiedAt < owner.validFrom ||
        Date.now() - verifiedAt.getTime() > 15 * 60 * 1000
      )
        await deny('MFA_REQUIRED', 'Verify your authenticator again for this action.');
      if (a.session.createdAt < owner.validFrom)
        await deny('FORBIDDEN', 'Sign in again to use your delegated financial permissions.');
      allowed = true;
    }
  }
  if (!allowed) {
    await deny('FORBIDDEN', 'You do not have permission for this record or field.');
  }
  if (options.fence) {
    const result = await db.collection<User>('users').updateOne(
      {
        _id: a.user._id,
        enabled: true,
        credentialVersion: a.user.credentialVersion,
        authorizationVersion: a.user.authorizationVersion,
      },
      { $inc: { fence: 1 } },
      { session: options.tx },
    );
    if (!result.modifiedCount) throw new AppError('AUTHORIZATION_CHANGED', 409);
  }
  return a;
}
export async function requireFinancialWorkspace(context: Context) {
  if (isPrincipal((await actor(context)).assignments)) throw new AppError('FORBIDDEN', 403);
}

export function accountDto(a: Actor) {
  return {
    id: a.user._id,
    email: a.user.email,
    displayName: a.user.displayName,
    roles: a.assignments.map((r) => r.roleId),
    privileged: a.privileged,
    needsMfa: a.needsMfa,
    mfaEnabled: !!a.user.mfaEncrypted,
    mustChangePassword: Boolean(a.user.mustChangePassword),
    expiresAt: new Date(
      Math.min(a.session.expiresAt.getTime(), a.session.idleExpiresAt.getTime()),
    ).toISOString(),
  };
}
