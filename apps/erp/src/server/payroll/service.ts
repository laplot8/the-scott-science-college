import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '../http';
import { database, write, change, type Store, type Tx } from '../registry/store';
import { actor, authorize, localDate } from '../identity/policy';
import { SCHOOL, type Context } from '../identity/types';
import { digest } from '../identity/crypto';
import { balanced, exact, pkr } from '../finance/money';
import type { RegistryRecord } from '../registry/schema';
import type { EmployeeAttendance } from '../attendance/schema';
import {
  contractInput,
  adjustmentInput,
  prepareInput,
  transitionInput,
  reviewInput,
  payInput,
  type Contract,
  type PayrollApproval,
  type SalaryAdjustment,
  type PayrollRun,
  type PayrollLine,
  type PayrollPeriod,
  type DraftLine,
  type PayEvent,
  type ExtraVerification,
} from './schema';
export function conflict(message: string): never {
  throw new AppError('PAYROLL_CONFLICT', 409, message);
}
export const payrollResource = (id = SCHOOL, ownerId?: string) => ({
  _id: id,
  schoolId: SCHOOL,
  ownerId,
  classification: 'payroll' as const,
});
export async function employee(db: Store, id: string, tx?: Tx) {
  z.uuid().parse(id);
  const p = await db
    .collection<RegistryRecord>('registryRecords')
    .findOne(
      { _id: id, schoolId: SCHOOL, active: true, 'data.kind': { $in: ['Teacher', 'Staff'] } },
      { session: tx },
    );
  if (!p || (p.data.kind !== 'Teacher' && p.data.kind !== 'Staff'))
    throw new AppError('NOT_FOUND', 404);
  return { record: p, ownerId: p.data.userId };
}
export async function payEvent(
  db: Store,
  tx: Tx,
  v: Omit<PayEvent, '_id' | 'schoolId' | 'createdAt'>,
) {
  const e: PayEvent = {
    ...v,
    _id: randomUUID(),
    schoolId: SCHOOL,
    createdAt: new Date(),
    legs: balanced(v.legs),
  };
  await db.collection<PayEvent>('payrollLedger').insertOne(e, { session: tx });
  return e;
}
export async function proposeContract(context: Context, raw: unknown, key: string) {
  const payload = contractInput.parse(raw);
  exact(BigInt(payload.base) + BigInt(payload.allowances));
  return write(
    context,
    'payroll.prepare',
    key,
    { type: 'contract', payload },
    async (db, tx, who) => {
      await employee(db, payload.personId, tx);
      const q: PayrollApproval = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        version: 1,
        state: 'Pending',
        kind: 'SalaryContractVersion',
        payload,
        proposerId: who,
        createdAt: new Date(),
      };
      await db.collection<PayrollApproval>('payrollApprovals').insertOne(q, { session: tx });
      return { id: q._id, version: 1 };
    },
    async () => payrollResource(),
  );
}
export async function proposeSalaryAdjustment(context: Context, raw: unknown, key: string) {
  const payload = adjustmentInput.parse(raw);
  return write(
    context,
    'payroll.prepare',
    key,
    { type: 'salaryAdjustment', payload },
    async (db, tx, who) => {
      await employee(db, payload.personId, tx);
      if (!payload.periodStart.endsWith('-01'))
        conflict('Use the start of a synthetic calendar payroll month.');
      if (payload.originalLineId) {
        const original = await db
          .collection<PayrollLine>('payrollLines')
          .findOne(
            { _id: payload.originalLineId, schoolId: SCHOOL, personId: payload.personId },
            { session: tx },
          );
        if (!original || payload.periodStart < original.end)
          conflict(
            'Exceptional correction must link this employee and a later period; historical approved money is never overwritten.',
          );
      }
      const q: PayrollApproval = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        version: 1,
        state: 'Pending',
        kind: 'SalaryAdjustmentRequest',
        payload,
        proposerId: who,
        createdAt: new Date(),
      };
      await db.collection<PayrollApproval>('payrollApprovals').insertOne(q, { session: tx });
      return { id: q._id, version: 1 };
    },
    async () => payrollResource(),
  );
}
export async function reviewSalaryProposal(
  context: Context,
  id: string,
  raw: unknown,
  key: string,
) {
  z.uuid().parse(id);
  const v = reviewInput.parse(raw);
  return write(
    context,
    'payroll.review',
    key,
    { type: 'salaryReview', id, v },
    async (db, tx, who) => {
      const q = await db
        .collection<PayrollApproval>('payrollApprovals')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!q) throw new AppError('NOT_FOUND', 404);
      if (q.proposerId === who) throw new AppError('SELF_APPROVAL_DENIED', 403);
      if (q.state !== 'Pending' || q.version !== v.version)
        conflict('Salary proposal changed or already reviewed.');
      let resultId: string | undefined;
      if (v.decision === 'Approved') {
        resultId = randomUUID();
        if (q.kind === 'SalaryContractVersion') {
          const p = contractInput.parse(q.payload);
          await employee(db, p.personId, tx);
          if (
            await db.collection<Contract>('salaryContracts').findOne(
              {
                schoolId: SCHOOL,
                personId: p.personId,
                start: { $lt: p.end },
                end: { $gt: p.start },
              },
              { session: tx },
            )
          )
            conflict('Effective contract versions cannot overlap.');
          const version = await db
            .collection<Contract>('salaryContracts')
            .countDocuments({ schoolId: SCHOOL, personId: p.personId }, { session: tx });
          const { reason: ignored, ...fields } = p;
          void ignored;
          await db.collection<Contract>('salaryContracts').insertOne(
            {
              ...fields,
              _id: resultId,
              schoolId: SCHOOL,
              version: version + 1,
              proposerId: q.proposerId,
              approverId: who,
              approvalId: id,
              createdAt: new Date(),
            },
            { session: tx },
          );
        } else {
          const p = adjustmentInput.parse(q.payload);
          await employee(db, p.personId, tx);
          await db.collection<SalaryAdjustment>('salaryAdjustments').insertOne(
            {
              ...p,
              _id: resultId,
              schoolId: SCHOOL,
              proposerId: q.proposerId,
              approverId: who,
              approvalId: id,
              createdAt: new Date(),
            },
            { session: tx },
          );
        }
      }
      const after = {
        ...q,
        version: q.version + 1,
        state: v.decision,
        reviewerId: who,
        decisionReason: v.reason,
        ...(resultId ? { resultId } : {}),
      };
      await db
        .collection<PayrollApproval>('payrollApprovals')
        .replaceOne({ _id: id, version: q.version }, after, { session: tx });
      await change(db, tx, who, id, v.reason, q, after);
      return { id, version: after.version, ...(resultId ? { resultId } : {}) };
    },
    async () => payrollResource(id),
  );
}
export async function calculateLine(
  db: Store,
  personId: string,
  start: string,
  end: string,
  tx?: Tx,
): Promise<DraftLine> {
  const { record, ownerId } = await employee(db, personId, tx);
  const contracts = await db
    .collection<Contract>('salaryContracts')
    .find(
      { schoolId: SCHOOL, personId, start: { $lte: start }, end: { $gte: end } },
      { session: tx },
    )
    .toArray();
  const c = contracts.length === 1 ? contracts[0] : undefined,
    blockers: string[] = [];
  if (!ownerId) conflict('An employee must have an explicit ERP account for private pay records.');
  if (!c)
    blockers.push(
      'PolicyPending: one approved contract must cover the complete payroll month; no inferred proration.',
    );
  if (c?.attendanceRule === 'PolicyPending')
    blockers.push('PolicyPending: attendance deduction authority is unapproved.');
  const workDates = c?.workDates.filter((d) => d >= start && d < end).sort() ?? [];
  if (!workDates.length) blockers.push('PolicyPending: approved synthetic work dates are missing.');
  const rows = await db
    .collection<EmployeeAttendance>('employeeAttendance')
    .find({ schoolId: SCHOOL, personId, date: { $in: workDates } }, { session: tx })
    .sort({ date: 1 })
    .toArray();
  if (
    rows.length !== workDates.length ||
    rows.some((r) => r.state !== 'Verified' || r.status === 'NotRecorded' || !r.verifiedBy)
  )
    blockers.push('PolicyPending: every configured work date needs verified recorded attendance.');
  const extras = await db
    .collection<ExtraVerification>('extraLectureVerifications')
    .find(
      { schoolId: SCHOOL, teacherId: personId, date: { $gte: start, $lt: end } },
      { session: tx },
    )
    .sort({ _id: 1 })
    .limit(501)
    .toArray();
  if (extras.length > 500) conflict('Extra teaching history requires pagination.');
  for (const e of extras) {
    const absence = await db.collection<EmployeeAttendance>('employeeAttendance').findOne(
      {
        _id: e.absenceId,
        schoolId: SCHOOL,
        state: 'Verified',
        status: 'Absent',
        version: e.absenceVersion,
      },
      { session: tx },
    );
    if (!absence)
      blockers.push('PolicyPending: source absence changed after replacement verification.');
  }
  if (extras.length && c?.extraLectureRate === undefined)
    blockers.push('PolicyPending: replacement bonus rate is not approved.');
  const adjustments = await db
    .collection<SalaryAdjustment>('salaryAdjustments')
    .find({ schoolId: SCHOOL, personId, periodStart: start }, { session: tx })
    .sort({ _id: 1 })
    .limit(501)
    .toArray();
  if (adjustments.length > 500) conflict('Salary adjustments require pagination.');
  const base = c?.base ?? '0',
    allowances = c?.allowances ?? '0',
    deductions = exact(
      BigInt(c?.fixedDeduction ?? '0') +
        (c?.attendanceRule === 'PerAbsentDay'
          ? BigInt(c.absentDayDeduction ?? '0') *
            BigInt(rows.filter((r) => r.state === 'Verified' && r.status === 'Absent').length)
          : 0n),
    );
  const extraBonus = exact(BigInt(c?.extraLectureRate ?? '0') * BigInt(extras.length));
  const adjustmentTotal = exact(
    adjustments.reduce(
      (s, a) => s + (a.kind === 'Deduction' ? -BigInt(a.amount) : BigInt(a.amount)),
      0n,
    ),
  );
  const total = exact(
    BigInt(base) +
      BigInt(allowances) -
      BigInt(deductions) +
      BigInt(extraBonus) +
      BigInt(adjustmentTotal),
  );
  if (BigInt(total) < 0n)
    blockers.push('PolicyPending: negative take-home pay/recoupment is not approved.');
  const attendance = rows.map((r) => ({
    id: r._id,
    version: r.version,
    date: r.date,
    status: r.status,
    verifiedBy: r.verifiedBy,
  }));
  const sources = {
    personId,
    ownerId,
    contractId: c?._id,
    contractVersion: c?.version,
    base,
    allowances,
    deductions,
    extraBonus,
    adjustments: adjustmentTotal,
    total,
    attendance,
    workDates,
    extraIds: extras.map((e) => e._id),
    adjustmentIds: adjustments.map((a) => a._id),
    blockers,
  };
  return {
    ...sources,
    name: record.data.name,
    status: blockers.length ? 'PolicyPending' : 'Ready',
    sourceHash: digest(JSON.stringify(sources)),
  };
}
async function linesFor(db: Store, ids: string[], start: string, end: string, tx?: Tx) {
  const lines: DraftLine[] = [];
  for (const id of [...ids].sort()) lines.push(await calculateLine(db, id, start, end, tx));
  return lines;
}
export async function preparePayroll(context: Context, raw: unknown, key: string) {
  const v = prepareInput.parse(raw);
  return write(
    context,
    'payroll.prepare',
    key,
    { type: 'payrollPrepare', v },
    async (db, tx, who) => {
      let p = await db
        .collection<PayrollPeriod>('payrollPeriods')
        .findOne({ schoolId: SCHOOL, start: v.start, end: v.end }, { session: tx });
      if (!p) {
        p = {
          _id: randomUUID(),
          schoolId: SCHOOL,
          start: v.start,
          end: v.end,
          syntheticOnly: true,
        };
        await db.collection<PayrollPeriod>('payrollPeriods').insertOne(p, { session: tx });
      }
      const lines = await linesFor(db, v.personIds, v.start, v.end, tx),
        row: PayrollRun = {
          _id: randomUUID(),
          schoolId: SCHOOL,
          version: 1,
          periodId: p._id,
          start: v.start,
          end: v.end,
          state: 'Draft',
          proposerId: who,
          lines,
          sourceHash: digest(JSON.stringify(lines)),
          createdAt: new Date(),
        };
      await db.collection<PayrollRun>('payrollRuns').insertOne(row, { session: tx });
      return { id: row._id, version: 1 };
    },
    async () => payrollResource(),
  );
}
async function run(db: Store, id: string, tx?: Tx) {
  z.uuid().parse(id);
  const r = await db
    .collection<PayrollRun>('payrollRuns')
    .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
  if (!r) throw new AppError('NOT_FOUND', 404);
  return r;
}
export async function transitionPayroll(
  context: Context,
  id: string,
  kind: 'refresh' | 'submit' | 'void',
  raw: unknown,
  key: string,
) {
  const v = transitionInput.parse(raw);
  return write(
    context,
    'payroll.prepare',
    key,
    { type: 'runTransition', id, kind, v },
    async (db, tx, who) => {
      const r = await run(db, id, tx);
      if (r.version !== v.version || r.state !== 'Draft' || r.proposerId !== who)
        conflict('Only its preparer may change the current Draft.');
      const lines =
        kind === 'refresh'
          ? await linesFor(
              db,
              r.lines.map((l) => l.personId),
              r.start,
              r.end,
              tx,
            )
          : r.lines;
      if (kind === 'submit' && lines.some((l) => l.status !== 'Ready'))
        conflict('Resolve PolicyPending inputs before submitting.');
      const after = {
        ...r,
        lines,
        sourceHash: digest(JSON.stringify(lines)),
        version: r.version + 1,
        state:
          kind === 'submit'
            ? ('Submitted' as const)
            : kind === 'void'
              ? ('Void' as const)
              : ('Draft' as const),
      };
      await db
        .collection<PayrollRun>('payrollRuns')
        .replaceOne({ _id: id, version: r.version }, after, { session: tx });
      await change(db, tx, who, id, v.reason, r, after);
      return { id, version: after.version };
    },
    async () => payrollResource(id),
  );
}
export async function reviewPayroll(context: Context, id: string, raw: unknown, key: string) {
  const v = reviewInput.parse(raw);
  return write(
    context,
    'payroll.review',
    key,
    { type: 'runReview', id, v },
    async (db, tx, who) => {
      const r = await run(db, id, tx);
      if (r.proposerId === who) throw new AppError('SELF_APPROVAL_DENIED', 403);
      if (r.state !== 'Submitted' || r.version !== v.version)
        conflict('Only current Submitted payroll can be reviewed.');
      if (v.decision === 'Approved') {
        const lines = await linesFor(
          db,
          r.lines.map((l) => l.personId),
          r.start,
          r.end,
          tx,
        );
        if (
          lines.some((l) => l.status !== 'Ready') ||
          digest(JSON.stringify(lines)) !== r.sourceHash
        )
          conflict(
            'Verified attendance, contract or bonus/adjustment inputs changed. Return the run and refresh before approving.',
          );
        for (const line of lines) {
          const row: PayrollLine = {
            ...line,
            _id: randomUUID(),
            schoolId: SCHOOL,
            runId: id,
            periodId: r.periodId,
            start: r.start,
            end: r.end,
            approvedBy: who,
            approvedAt: new Date(),
          };
          await db.collection<PayrollLine>('payrollLines').insertOne(row, { session: tx });
          for (const bonusId of line.extraIds)
            await db
              .collection<{ _id: string; schoolId: string; bonusId: string; runId: string }>(
                'payrollBonusClaims',
              )
              .insertOne(
                { _id: randomUUID(), schoolId: SCHOOL, bonusId, runId: id },
                { session: tx },
              );
          for (const adjustmentId of line.adjustmentIds)
            await db
              .collection<{ _id: string; schoolId: string; adjustmentId: string; runId: string }>(
                'payrollAdjustmentClaims',
              )
              .insertOne(
                { _id: randomUUID(), schoolId: SCHOOL, adjustmentId, runId: id },
                { session: tx },
              );
        }
        const amount = exact(lines.reduce((s, l) => s + BigInt(l.total), 0n));
        await payEvent(db, tx, {
          kind: 'PayrollApproved',
          sourceId: id,
          amount,
          date: localDate(),
          actorId: who,
          legs: [
            { account: 'PayrollExpense', delta: amount },
            { account: 'PayrollPayable', delta: exact(-BigInt(amount)) },
          ],
        });
      }
      const after = {
        ...r,
        version: r.version + 1,
        state:
          v.decision === 'Approved'
            ? ('Approved' as const)
            : v.decision === 'Returned'
              ? ('Draft' as const)
              : ('Void' as const),
        reviewerId: who,
        decisionReason: v.reason,
      };
      await db
        .collection<PayrollRun>('payrollRuns')
        .replaceOne({ _id: id, version: r.version }, after, { session: tx });
      await change(db, tx, who, id, v.reason, r, after);
      return { id, version: after.version };
    },
    async () => payrollResource(id),
  );
}
export async function payPayroll(context: Context, id: string, raw: unknown, key: string) {
  const v = payInput.parse(raw);
  return write(
    context,
    'payroll.prepare',
    key,
    { type: 'runPaid', id, v },
    async (db, tx, who) => {
      const r = await run(db, id, tx);
      if (r.state !== 'Approved' || r.version !== v.version)
        conflict('Only current independently Approved payroll may be recorded Paid.');
      if (v.date > localDate() || v.date < r.end)
        conflict('Payment must follow the complete payroll month and not be future-dated.');
      const approvedLines = await db
        .collection<PayrollLine>('payrollLines')
        .find({ schoolId: SCHOOL, runId: id }, { session: tx })
        .limit(51)
        .toArray();
      const amount = exact(approvedLines.reduce((s, l) => s + BigInt(l.total), 0n));
      const liability = await db
        .collection<PayEvent>('payrollLedger')
        .findOne({ schoolId: SCHOOL, sourceId: id, kind: 'PayrollApproved' }, { session: tx });
      if (
        approvedLines.length !== r.lines.length ||
        approvedLines.length > 50 ||
        !liability ||
        liability.amount !== amount
      )
        conflict('Approved salary sources do not reconcile to the liability.');
      if (v.date < liability.date) conflict('Payment cannot predate its approved liability.');
      await payEvent(db, tx, {
        kind: 'PayrollPaid',
        sourceId: id,
        amount,
        date: v.date,
        actorId: who,
        reference: v.reference,
        legs: [
          { account: 'PayrollPayable', delta: amount },
          { account: 'Cash:LocalDemo', delta: exact(-BigInt(amount)) },
        ],
      });
      const after = {
        ...r,
        version: r.version + 1,
        state: 'Paid' as const,
        paidAt: new Date(),
        paymentReference: v.reference,
      };
      await db
        .collection<PayrollRun>('payrollRuns')
        .replaceOne({ _id: id, version: r.version }, after, { session: tx });
      await change(db, tx, who, id, v.reason, r, after);
      return { id, version: after.version };
    },
    async () => payrollResource(id),
  );
}
export async function payrollView(context: Context, raw: unknown = {}) {
  const query = z
    .object({
      employeeSearch: z.string().trim().max(80).default(''),
      employeePage: z.coerce.number().int().min(1).max(2000).default(1),
    })
    .strict()
    .parse(raw);
  const db = await database(),
    a = await actor(context, db),
    office = a.assignments.some((r) =>
      r.grants.some((g) => g.action === 'payroll.office' && ['office', 'school'].includes(g.scope)),
    );
  await authorize(
    context,
    office ? 'payroll.office' : 'payroll.read',
    payrollResource(SCHOOL, a.user._id),
  );
  const literal = query.employeeSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const peopleFilter = {
    schoolId: SCHOOL,
    active: true,
    'data.kind': { $in: ['Teacher', 'Staff'] },
    ...(literal
      ? {
          $or: [
            { _id: query.employeeSearch },
            { 'data.code': { $regex: literal, $options: 'i' } },
            { 'data.name': { $regex: literal, $options: 'i' } },
          ],
        }
      : {}),
  };
  const peopleTotal = office
    ? await db.collection<RegistryRecord>('registryRecords').countDocuments(peopleFilter)
    : 0;
  const people = office
    ? await db
        .collection<RegistryRecord>('registryRecords')
        .find(peopleFilter)
        .sort({ 'data.code': 1, _id: 1 })
        .skip((query.employeePage - 1) * 50)
        .limit(50)
        .toArray()
    : [];
  const runs = office
    ? await db
        .collection<PayrollRun>('payrollRuns')
        .find({ schoolId: SCHOOL })
        .sort({ createdAt: -1 })
        .limit(501)
        .toArray()
    : [];
  const contracts = office
    ? await db
        .collection<Contract>('salaryContracts')
        .find({ schoolId: SCHOOL })
        .limit(501)
        .toArray()
    : [];
  const proposals = office
    ? await db
        .collection<PayrollApproval>('payrollApprovals')
        .find({ schoolId: SCHOOL })
        .sort({ createdAt: -1 })
        .limit(501)
        .toArray()
    : [];
  const lines = await db
    .collection<PayrollLine>('payrollLines')
    .find({ schoolId: SCHOOL, ...(office ? {} : { ownerId: a.user._id }) })
    .sort({ approvedAt: -1 })
    .limit(501)
    .toArray();
  if ([runs, contracts, proposals, lines].some((list) => list.length > 500))
    conflict('Use scoped paginated payroll history before live scale.');
  const ownLines = [];
  for (const l of lines) {
    const paid = await db
      .collection<PayEvent>('payrollLedger')
      .findOne({ schoolId: SCHOOL, sourceId: l.runId, kind: 'PayrollPaid' });
    ownLines.push({ ...l, paymentStatus: paid ? 'Paid' : 'Unpaid' });
  }
  const current = await actor(context, db);
  if (current.needsMfa || JSON.stringify(current.assignments) !== JSON.stringify(a.assignments))
    throw new AppError('AUTHORIZATION_CHANGED', 409);
  return {
    syntheticOnly: true,
    office,
    employeePage: query.employeePage,
    employeeSearch: query.employeeSearch,
    peopleTotal,
    peopleHasNext: query.employeePage * 50 < peopleTotal,
    people: people.map((p) => ({ id: p._id, name: p.data.name, kind: p.data.kind })),
    runs,
    contracts,
    proposals,
    lines: ownLines,
  };
}
export async function payslip(context: Context, id: string) {
  z.uuid().parse(id);
  const db = await database(),
    l = await db.collection<PayrollLine>('payrollLines').findOne({ _id: id, schoolId: SCHOOL });
  if (!l) throw new AppError('NOT_FOUND', 404);
  const a = await actor(context, db),
    office = a.assignments.some((r) => r.grants.some((g) => g.action === 'payroll.office'));
  await authorize(
    context,
    office ? 'payroll.office' : 'payroll.read',
    payrollResource(id, l.ownerId),
  );
  const r = await db
    .collection<PayEvent>('payrollLedger')
    .findOne({ schoolId: SCHOOL, sourceId: l.runId, kind: 'PayrollPaid' });
  await authorize(
    context,
    office ? 'payroll.office' : 'payroll.read',
    payrollResource(id, l.ownerId),
  );
  return `SYNTHETIC LOCAL PAYSLIP — NOT REAL PAY ADVICE\n${l.name}\nPeriod ${l.start} to ${l.end} (exclusive)\nBase ${pkr(l.base)}\nAllowances ${pkr(l.allowances)}\nDeductions ${pkr(l.deductions)}\nVerified extra teaching ${pkr(l.extraBonus)}\nApproved adjustments ${pkr(l.adjustments)}\nTotal ${pkr(l.total)}\n${r ? 'Paid' : 'Unpaid'}\nSource ${l._id}; contract ${l.contractId} v${l.contractVersion}; attendance ${l.attendance.map((a) => `${a.id}@${a.version}`).join(', ')}\n`;
}
