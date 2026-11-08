import 'server-only';
import { z } from 'zod';
import type { mongo } from 'mongoose';
import { SCHOOL, type Action, type Actor, type RoleAssignment, type Tx } from './types';

const principalFinanceActions = new Set<Action>([
  'fees.read',
  'finance.prepare',
  'finance.approve',
  'payroll.read',
  'payroll.office',
  'payroll.prepare',
  'payroll.review',
  'expense.read',
  'expense.prepare',
  'expense.review',
]);

export function isPrincipal(assignments: readonly RoleAssignment[]) {
  return assignments.some((assignment) => assignment.roleId === 'Principal');
}

export function delegatesFinancialScope(assignments: readonly RoleAssignment[]) {
  return assignments.some(
    (assignment) =>
      assignment.roleId !== 'Principal' &&
      assignment.grants.some(
        (grant) => grant.scope !== 'own' && principalFinanceActions.has(grant.action),
      ),
  );
}

export function effectiveFinanceAssignments(assignments: RoleAssignment[]) {
  const principal = isPrincipal(assignments);
  return assignments.map((assignment) => ({
    ...assignment,
    grants: assignment.grants.flatMap((grant) => {
      // Stored role grants can predate the owner boundary. Only the separate
      // Owner assignment supplies aggregate reporting, regardless of role.
      if (grant.action === 'finance.summary' || grant.action === 'fees.status.read') return [];
      if (!principal || !principalFinanceActions.has(grant.action)) return [grant];
      if (
        assignment.roleId === 'Principal' &&
        grant.action === 'fees.read' &&
        grant.scope === 'school' &&
        grant.fields.includes('basic')
      )
        return [
          {
            action: 'fees.status.read' as const,
            scope: 'school' as const,
            fields: ['basic' as const],
          },
        ];
      return [];
    }),
  }));
}

export const ownerFinanceActions = [
  'finance.summary',
  'finance.approve',
  'payroll.review',
  'expense.review',
] as const;
type OwnerFinanceAction = (typeof ownerFinanceActions)[number];
const permissions = z.array(z.enum(ownerFinanceActions)).min(1).max(ownerFinanceActions.length);

export async function ownerFinanceAssignment(db: mongo.Db, a: Actor, tx?: Tx) {
  if (isPrincipal(a.assignments)) return null;
  const now = new Date();
  const assignment = await db
    .collection<{ _id: string; permissions: unknown; validFrom: Date }>('financeOwnerAssignments')
    .findOne(
      {
        _id: a.user._id,
        schoolId: SCHOOL,
        kind: 'OwnerFinance',
        enabled: true,
        credentialVersion: a.user.credentialVersion,
        authorizationVersion: a.user.authorizationVersion,
        validFrom: { $lte: now },
        validUntil: { $gt: now },
      },
      { session: tx, projection: { permissions: 1, validFrom: 1 } },
    );
  const parsed = permissions.safeParse(assignment?.permissions);
  if (!assignment || !parsed.success || new Set(parsed.data).size !== parsed.data.length)
    return null;
  return { permissions: parsed.data, validFrom: assignment.validFrom };
}

export function ownerFinanceAction(action: Action): action is OwnerFinanceAction {
  return ownerFinanceActions.some((permission) => permission === action);
}
