import 'server-only';
import { database } from '../db';
import { AppError } from '../http';
import { actor, authorize, localDate } from '../identity/policy';
import { SCHOOL, type Context } from '../identity/types';
import { audit } from '../platform';
import { addDays } from '../scheduling/schema';
import { dashboardAdministrativeQuery } from './schema';

export async function dashboardAdministration(context: Context, raw: unknown) {
  const q = dashboardAdministrativeQuery.parse(raw);
  const from = q.from ?? localDate();
  const to = q.to ?? from;
  if (to < from || to > addDays(from, 30)) throw new AppError('INVALID_RANGE', 400);

  const db = await database();
  const a = await actor(context, db);
  const resource = { _id: SCHOOL, schoolId: SCHOOL };
  const actions = (['roles.manage', 'communication.dispatch'] as const).filter((action) =>
    a.assignments.some((r) =>
      r.grants.some(
        (g) =>
          g.action === action &&
          g.fields.includes('basic') &&
          ['school', 'office'].includes(g.scope),
      ),
    ),
  );
  if (!actions.length) throw new AppError('FORBIDDEN', 403);
  for (const action of actions) await authorize(context, action, resource, { db });

  const deniedAuthorizationEvents = actions.includes('roles.manage')
    ? await db.collection('auditEvents').countDocuments({
        outcome: 'denied',
        occurredAt: {
          $gte: new Date(`${from}T00:00:00+05:00`),
          $lt: new Date(`${addDays(to, 1)}T00:00:00+05:00`),
        },
      })
    : undefined;
  const failedInternalNotifications = actions.includes('communication.dispatch')
    ? await db.collection('outboxEvents').countDocuments({
        schoolId: SCHOOL,
        kind: { $in: ['notice-notify', 'ticket-notify'] },
        state: 'Failed',
      })
    : undefined;
  for (const action of actions) await authorize(context, action, resource, { db });
  await audit(db, {
    actorId: a.user._id,
    action: 'dashboard.administration.read',
    resourceId: SCHOOL,
    requestId: crypto.randomUUID(),
    outcome: 'allowed',
  });
  return { from, to, deniedAuthorizationEvents, failedInternalNotifications };
}
