import 'server-only';
import { randomUUID } from 'node:crypto';
import { database, transaction, previewTransaction } from '../db';
import { actor, authorize, localDate } from '../identity/policy';
import { ownerFinanceAssignment } from '../identity/finance-access';
import { config } from '../config';
import { digest, equal, encrypt, decrypt, opaqueToken } from '../identity/crypto';
import { SCHOOL, type Context, type Resource, type Action } from '../identity/types';
import { AppError } from '../http';
import { audit, rateLimit } from '../platform';
import { liveLesson, ownPerson } from '../academic';
import {
  previewAttendance,
  confirmAttendance,
  requestLeave,
  reviewLeave,
} from '../attendance/service';
import { createItem } from '../learning/service';
import { createNotice, createTicket, authorResource } from '../communications/service';
import { reviewFee } from '../fees/service';
import type { Proposal as FeeProposal } from '../fees/schema';
import type { LeaveRequest } from '../attendance/schema';
import type { Store, Tx } from '../registry/store';
import { authoritySnapshot } from './tools';
import {
  actionInput,
  confirmationInput,
  cancellationInput,
  type ActionInput,
} from './actions-schema';
import { schedule } from '../scheduling/service';
import { dateSchema } from '../registry/schema';
import { z } from 'zod';
import { requestReport } from '../reports/service';
import { reportScope, buildSnapshot } from '../reports/snapshot';
export interface ActionProposal {
  _id: string;
  schoolId: string;
  actorId: string;
  conversationId: string;
  tokenHash: string;
  tool: ActionInput['tool'];
  state: 'Pending' | 'Confirmed' | 'Cancelled';
  payloadEncrypted: string;
  previewEncrypted: string;
  previewHash: string;
  authorityHash: string;
  nonceHash: string;
  previewKey: string;
  permission: Action;
  resource: Resource;
  integrityHash: string;
  createdAt: Date;
  expiresAt: Date;
}
export interface ActionReceipt {
  _id: string;
  schoolId: string;
  proposalId: string;
  conversationId: string;
  actorId: string;
  tool: ActionInput['tool'];
  resourceId: string;
  version: number;
  at: Date;
}
const unavailable = () =>
  new AppError('ACTION_UNAVAILABLE', 404, 'Private action proposal unavailable.');
const stale = () =>
  new AppError(
    'ACTION_REVALIDATION_REQUIRED',
    409,
    'The source, policy or confirmation changed. Create and review a fresh proposal.',
  );
function integrity(p: Omit<ActionProposal, 'integrityHash'>) {
  return digest(
    JSON.stringify([
      p._id,
      p.actorId,
      p.conversationId,
      p.tokenHash,
      p.tool,
      p.payloadEncrypted,
      p.previewEncrypted,
      p.previewHash,
      p.authorityHash,
      p.nonceHash,
      p.previewKey,
      p.permission,
      p.resource,
      p.createdAt.toISOString(),
      p.expiresAt.toISOString(),
    ]),
  );
}
async function owned(context: Context, id: string, db: Store, tx?: Tx) {
  const a = await actor(context, db, tx);
  if (a.needsMfa) throw new AppError('MFA_REQUIRED', 403);
  const p = await db
    .collection<ActionProposal>('aiActionProposals')
    .findOne(
      { _id: id, schoolId: SCHOOL, actorId: a.user._id, tokenHash: context.tokenHash },
      { session: tx },
    );
  if (!p) throw unavailable();
  if (
    p.tool === 'reviewFeeRequest' &&
    !(await ownerFinanceAssignment(db, a, tx))?.permissions.includes('finance.approve')
  )
    throw unavailable();
  if (!equal(p.integrityHash, integrity(p))) throw stale();
  await authorize(context, p.permission, p.resource, { db, tx });
  return p;
}
async function scope(context: Context, v: ActionInput, db: Store, tx: Tx) {
  const who = await actor(context, db, tx);
  let permission: Action, resource: Resource, target: unknown;
  switch (v.tool) {
    case 'requestScopedReport': {
      const report = await reportScope(context, v.input, 'report.generate', db, tx),
        data = await buildSnapshot(context, v.input, db, tx);
      permission = 'report.generate';
      resource = report.resource;
      target = {
        snapshotHash: digest(JSON.stringify(data)),
        eligibleStudents: data.students.length,
        section: data.section,
        subject: data.subject,
      };
      break;
    }
    case 'recordAttendance':
    case 'createDiaryDraft':
      permission = v.tool === 'recordAttendance' ? 'attendance.take' : 'learning.write';
      resource = (await liveLesson(db, v.input.occurrenceId, tx)).resource;
      break;
    case 'requestOwnLeave': {
      const own = await ownPerson(db, context, tx);
      if (!own.rows.some((p) => p._id === v.input.personId)) throw new AppError('FORBIDDEN', 403);
      permission = 'leave.request';
      resource = { _id: v.input.personId, schoolId: SCHOOL, ownerId: who.user._id };
      break;
    }
    case 'draftNotice': {
      const author = await authorResource(context, v.input.audience, db, tx);
      permission = author.action;
      resource = author.resource;
      break;
    }
    case 'prepareOfficeRequest':
      if (!who.assignments.some((a) => a.roleId === 'Clerk')) throw new AppError('FORBIDDEN', 403);
      permission = 'ticket.create';
      resource = {
        _id: SCHOOL,
        schoolId: SCHOOL,
        ownerId: who.user._id,
        classification: 'support',
        participants: [who.user._id],
      };
      break;
    case 'reviewLeaveRequest': {
      if (!who.assignments.some((a) => a.roleId === 'Principal'))
        throw new AppError('FORBIDDEN', 403);
      const leave = await db
        .collection<LeaveRequest>('leaveRequests')
        .findOne({ _id: v.input.id, schoolId: SCHOOL }, { session: tx });
      if (!leave) throw unavailable();
      permission = 'leave.review';
      resource = { _id: leave._id, schoolId: SCHOOL, ownerId: leave.ownerId };
      target = {
        id: leave._id,
        version: leave.version,
        ownerId: leave.ownerId,
        personId: leave.personId,
        start: leave.start,
        end: leave.end,
        state: leave.state,
      };
      break;
    }
    case 'reviewFeeRequest': {
      if (!(await ownerFinanceAssignment(db, who, tx))?.permissions.includes('finance.approve'))
        throw new AppError('FORBIDDEN', 403);
      const fee = await db
        .collection<FeeProposal>('financeApprovals')
        .findOne({ _id: v.input.id, schoolId: SCHOOL }, { session: tx });
      if (!fee) throw unavailable();
      permission = 'finance.approve';
      resource = { _id: fee._id, schoolId: SCHOOL, proposerId: fee.proposerId };
      target = {
        id: fee._id,
        version: fee.version,
        proposerId: fee.proposerId,
        state: fee.state,
        kind: fee.kind,
        proposed: fee.payload,
      };
      break;
    }
  }
  await authorize(context, permission, resource, { db, tx });
  const policies = [];
  for (const name of ['attendancePolicies', 'learningPolicies'])
    policies.push([
      name,
      await db
        .collection(name)
        .find({ schoolId: SCHOOL, active: true }, { session: tx })
        .project({ _id: 1, version: 1 })
        .sort({ _id: 1 })
        .limit(5)
        .toArray(),
    ]);
  return {
    permission,
    resource,
    target,
    prerequisites: { localDate: localDate(), policyHash: digest(JSON.stringify(policies)) },
  };
}
async function execute(context: Context, v: ActionInput, key: string, previewKey: string) {
  switch (v.tool) {
    case 'requestScopedReport':
      return requestReport(context, v.input, key);
    case 'recordAttendance': {
      const p = await previewAttendance(context, v.input, previewKey);
      const result = await confirmAttendance(
        context,
        { previewId: p.id, expectedVersion: p.version, confirm: true, reason: v.input.reason },
        key,
      );
      return result;
    }
    case 'requestOwnLeave':
      return requestLeave(context, v.input, key);
    case 'createDiaryDraft':
      return createItem(context, v.input, key);
    case 'draftNotice':
      return createNotice(context, v.input, key);
    case 'prepareOfficeRequest':
      return createTicket(context, v.input, key);
    case 'reviewLeaveRequest':
      return reviewLeave(context, v.input.id, v.input.decision, key);
    case 'reviewFeeRequest':
      return reviewFee(context, v.input.id, v.input.decision, key);
  }
}
async function inspect(
  context: Context,
  v: ActionInput,
  key: string,
  previewKey: string,
  db: Store,
  tx: Tx,
) {
  const s = await scope(context, v, db, tx);
  if (v.tool === 'recordAttendance') {
    const p = await previewAttendance(context, v.input, previewKey);
    return {
      ...s,
      preview: {
        operation: v.tool,
        prerequisites: s.prerequisites,
        occurrenceId: v.input.occurrenceId,
        version: p.version,
        policyId: p.policyId,
        sourceHash: p.sourceHash,
        counts: p.counts,
        rows: p.rows,
        guardianDelivery: 'BlockedConfiguration',
      },
    };
  }
  // Execute exactly the manual service inside a transaction that is always rolled back.
  await execute(context, v, key, previewKey);
  return {
    ...s,
    preview: {
      operation: v.tool,
      prerequisites: s.prerequisites,
      proposed: v.input,
      ...(s.target ? { currentSource: s.target } : {}),
      outcome: ['createDiaryDraft', 'draftNotice'].includes(v.tool)
        ? 'Draft only; publication needs its separate workflow'
        : v.tool === 'requestOwnLeave'
          ? 'Pending independent leave review'
          : 'Governed manual service; no automatic external send',
    },
  };
}
export async function proposeAction(context: Context, raw: unknown) {
  if (config().ERP_AI_LOCAL_ADAPTER !== 'deterministic')
    throw new AppError('LOCAL_ADAPTER_DISABLED', 503);
  const v = actionInput.parse(raw),
    a = await actor(context);
  if (a.needsMfa) throw new AppError('MFA_REQUIRED', 403);
  await rateLimit(`ai-action:${a.user._id}`, 20, 3600);
  const id = randomUUID(),
    previewKey = randomUUID(),
    token = opaqueToken();
  const authority = (await authoritySnapshot(context)).fingerprint;
  const inspected = await previewTransaction((db, tx) =>
    inspect(context, v, id, previewKey, db, tx),
  );
  if ((await authoritySnapshot(context)).fingerprint !== authority) throw stale();
  const previewText = JSON.stringify(inspected.preview);
  if (Buffer.byteLength(previewText, 'utf8') > 100000) throw new AppError('NARROW_FILTERS', 413);
  const p: ActionProposal = {
    _id: id,
    schoolId: SCHOOL,
    actorId: a.user._id,
    conversationId: v.conversationId ?? randomUUID(),
    tokenHash: context.tokenHash,
    tool: v.tool,
    state: 'Pending',
    payloadEncrypted: encrypt(JSON.stringify(v)),
    previewEncrypted: encrypt(previewText),
    previewHash: digest(previewText),
    authorityHash: digest(authority),
    nonceHash: digest(token),
    previewKey,
    permission: inspected.permission,
    resource: inspected.resource,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 5 * 60000),
    integrityHash: '',
  };
  p.integrityHash = integrity(p);
  await transaction(async (db, tx) => {
    await authorize(context, p.permission, p.resource, { db, tx, fence: true });
    await db.collection<ActionProposal>('aiActionProposals').insertOne(p, { session: tx });
    await audit(
      db,
      {
        actorId: a.user._id,
        action: 'ai.action.propose',
        resourceId: id,
        requestId: id,
        outcome: 'allowed',
      },
      tx,
    );
  });
  if (v.tool === 'reviewFeeRequest') await owned(context, id, await database());
  return {
    id,
    token,
    tool: v.tool,
    state: p.state,
    preview: inspected.preview,
    expiresAt: p.expiresAt.toISOString(),
    syntheticOnly: true,
  };
}
export async function confirmAction(context: Context, raw: unknown) {
  if (config().ERP_AI_LOCAL_ADAPTER !== 'deterministic')
    throw new AppError('LOCAL_ADAPTER_DISABLED', 503);
  const v = confirmationInput.parse(raw);
  return transaction(async (db, tx) => {
    const p = await owned(context, v.id, db, tx);
    if (!equal(digest(v.token), p.nonceHash)) throw unavailable();
    if (p.expiresAt <= new Date() || p.state === 'Cancelled') throw stale();
    const receipt = await db
      .collection<ActionReceipt>('aiActionReceipts')
      .findOne({ proposalId: p._id, schoolId: SCHOOL }, { session: tx });
    if (p.state === 'Confirmed') {
      if (!receipt) throw stale();
      return receipt;
    }
    if (digest((await authoritySnapshot(context)).fingerprint) !== p.authorityHash) throw stale();
    const input = actionInput.parse(JSON.parse(decrypt(p.payloadEncrypted)));
    // This inspection is part of the eventual commit transaction. Its simulated writes must
    // not run here: attendance preview is safe preparation, other source versions are checked
    // by canonical services; compare the stored target/intent before executing exactly once.
    const s = await scope(context, input, db, tx);
    const preview = JSON.parse(decrypt(p.previewEncrypted)) as {
      currentSource?: unknown;
      prerequisites: unknown;
    };
    if (JSON.stringify(s.prerequisites) !== JSON.stringify(preview.prerequisites)) throw stale();
    if (input.tool === 'recordAttendance') {
      const now = await previewAttendance(context, input.input, p.previewKey);
      const current = {
        operation: input.tool,
        prerequisites: s.prerequisites,
        occurrenceId: input.input.occurrenceId,
        version: now.version,
        policyId: now.policyId,
        sourceHash: now.sourceHash,
        counts: now.counts,
        rows: now.rows,
        guardianDelivery: 'BlockedConfiguration',
      };
      if (digest(JSON.stringify(current)) !== p.previewHash) throw stale();
    } else if (JSON.stringify(s.target) !== JSON.stringify(preview.currentSource)) throw stale();
    const claimed = await db
      .collection<ActionProposal>('aiActionProposals')
      .updateOne(
        { _id: p._id, state: 'Pending' },
        { $set: { state: 'Confirmed' } },
        { session: tx },
      );
    if (!claimed.modifiedCount) throw stale();
    const result = await execute(context, input, p._id, p.previewKey);
    const saved: ActionReceipt = {
      _id: randomUUID(),
      schoolId: SCHOOL,
      proposalId: p._id,
      conversationId: p.conversationId,
      actorId: p.actorId,
      tool: p.tool,
      resourceId: result.id,
      version: result.version,
      at: new Date(),
    };
    await db.collection<ActionReceipt>('aiActionReceipts').insertOne(saved, { session: tx });
    await audit(
      db,
      {
        actorId: p.actorId,
        action: 'ai.action.confirm',
        resourceId: result.id,
        requestId: p._id,
        outcome: 'allowed',
      },
      tx,
    );
    return saved;
  });
}
export async function cancelAction(context: Context, raw: unknown) {
  const v = cancellationInput.parse(raw);
  return transaction(async (db, tx) => {
    const p = await owned(context, v.id, db, tx);
    if (p.state !== 'Pending') throw stale();
    await db
      .collection<ActionProposal>('aiActionProposals')
      .updateOne(
        { _id: p._id, state: 'Pending' },
        { $set: { state: 'Cancelled' } },
        { session: tx },
      );
    await audit(
      db,
      {
        actorId: p.actorId,
        action: 'ai.action.cancel',
        resourceId: p._id,
        requestId: randomUUID(),
        outcome: 'allowed',
      },
      tx,
    );
    return { id: p._id, state: 'Cancelled' };
  });
}
export async function actionHistory(context: Context) {
  const a = await actor(context);
  if (a.needsMfa) throw new AppError('MFA_REQUIRED', 403);
  const db = await database();
  const canReviewFees = (await ownerFinanceAssignment(db, a))?.permissions.includes(
    'finance.approve',
  );
  const rows = await db
    .collection<ActionProposal>('aiActionProposals')
    .find({
      schoolId: SCHOOL,
      actorId: a.user._id,
      tokenHash: context.tokenHash,
      ...(!canReviewFees ? { tool: { $ne: 'reviewFeeRequest' } } : {}),
    })
    .sort({ createdAt: -1 })
    .limit(25)
    .toArray();
  const current = await actor(context, db);
  if (
    current.needsMfa ||
    (canReviewFees &&
      !(await ownerFinanceAssignment(db, current))?.permissions.includes('finance.approve'))
  )
    throw stale();
  return rows.map((p) => ({
    id: p._id,
    tool: p.tool,
    state: p.state === 'Pending' && p.expiresAt <= new Date() ? 'Expired' : p.state,
    at: p.createdAt.toISOString(),
  }));
}
export async function actionsView(context: Context, raw: unknown = {}) {
  const q = z
      .object({ date: dateSchema.default(localDate()) })
      .strict()
      .parse(raw),
    a = await actor(context),
    db = await database();
  if (a.needsMfa) throw new AppError('MFA_REQUIRED', 403);
  const has = (action: Action) =>
    a.assignments.some((r) =>
      r.grants.some((g) => g.action === action && g.fields.includes('basic')),
    );
  const allowed: ActionInput['tool'][] = [];
  if (has('attendance.take')) allowed.push('recordAttendance');
  if (has('report.generate')) allowed.push('requestScopedReport');
  if (has('leave.request')) allowed.push('requestOwnLeave');
  if (has('learning.write')) allowed.push('createDiaryDraft');
  if (has('notice.write') || has('notice.manage')) allowed.push('draftNotice');
  if (
    a.assignments.some(
      (r) =>
        r.roleId === 'Clerk' &&
        r.grants.some((g) => g.action === 'ticket.create' && g.fields.includes('support')),
    )
  )
    allowed.push('prepareOfficeRequest');
  if (a.assignments.some((r) => r.roleId === 'Principal') && has('leave.review'))
    allowed.push('reviewLeaveRequest');
  if ((await ownerFinanceAssignment(db, a))?.permissions.includes('finance.approve'))
    allowed.push('reviewFeeRequest');
  const own = await ownPerson(db, context),
    teacherIds = own.rows.filter((p) => p.data.kind === 'Teacher').map((p) => p._id);
  const lessons =
    teacherIds.length && has('schedule.read')
      ? (await schedule(context, { start: q.date })).rows.filter(
          (r) => r.date === q.date && teacherIds.includes(r.teacherId),
        )
      : [];
  const current = await actor(context);
  if (JSON.stringify(current.assignments) !== JSON.stringify(a.assignments)) throw stale();
  return {
    allowed,
    adapter: config().ERP_AI_LOCAL_ADAPTER,
    date: q.date,
    lessons: lessons.map((r) => ({
      id: r._id,
      sectionId: r.sectionId,
      subjectId: r.subjectId,
      assignmentId: r.assignmentId,
      label: `${r.date} · ${r.sectionName} · ${r.subjectName} · minute ${r.startMinute}`,
    })),
    people: own.rows.map((p) => ({ id: p._id, label: p.data.name })),
    history: await actionHistory(context),
  };
}
