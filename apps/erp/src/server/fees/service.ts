import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '../http';
import { actor, authorize, localDate } from '../identity/policy';
import { isPrincipal } from '../identity/finance-access';
import { transaction } from '../db';
import { SCHOOL, type Context } from '../identity/types';
import { database, reference, write, change, type Store, type Tx } from '../registry/store';
import type { RegistryRecord, Enrollment } from '../registry/schema';
import { exact, balanced, pkr } from '../finance/money';
import {
  planInput,
  chargeInput,
  paymentInput,
  adjustmentInput,
  reviewInput,
  filters,
  type Entry,
  type Allocation,
  type Receipt,
  type Plan,
  type Proposal,
  type Adjustment,
} from './schema';
import { statusFilters, type PaymentStatus } from './status-contract';
const notFound = () => new AppError('NOT_FOUND', 404);
function fail(message: string): never {
  throw new AppError('FINANCIAL_CONFLICT', 409, message);
}
const resource = (id = SCHOOL, ownerId?: string) => ({ _id: id, schoolId: SCHOOL, ownerId });
export async function feeData(db: Store, studentId: string, tx?: Tx) {
  const events = await db
    .collection<Entry>('feeEntries')
    .find({ schoolId: SCHOOL, studentId }, { session: tx })
    .sort({ createdAt: 1, _id: 1 })
    .limit(2001)
    .toArray();
  const allocations = await db
    .collection<Allocation>('feeAllocations')
    .find({ schoolId: SCHOOL, studentId }, { session: tx })
    .limit(10001)
    .toArray();
  if (events.length > 2000 || allocations.length > 10000)
    fail('Account history needs paginated reconciliation before further posting.');
  const reversed = new Set(events.filter((e) => e.originalId).map((e) => e.originalId));
  const charges = events
    .filter((e) => e.kind === 'Charge')
    .map((e) => {
      const used = allocations
        .filter((a) => a.chargeId === e._id && !reversed.has(a.eventId))
        .reduce((s, a) => s + BigInt(a.amount), 0n);
      const outstanding = reversed.has(e._id) ? 0n : BigInt(e.amount) - used;
      if (outstanding < 0n) fail('Ledger allocations exceed charge.');
      return { ...e, outstanding: exact(outstanding), voided: reversed.has(e._id) };
    });
  for (const event of events) balanced(event.legs);
  const control = events
    .flatMap((e) => e.legs)
    .filter((l) => l.account === `Receivable:${studentId}`)
    .reduce((s, l) => s + BigInt(l.delta), 0n);
  if (control !== charges.reduce((s, c) => s + BigInt(c.outstanding), 0n))
    fail('Receivable control journal differs from source allocations.');
  return { events, allocations, reversed, charges };
}
async function posted(
  db: Store,
  tx: Tx,
  data: Omit<Entry, '_id' | 'schoolId' | 'createdAt'>,
  links: { chargeId: string; amount: string }[] = [],
) {
  const row: Entry = {
    ...data,
    _id: randomUUID(),
    schoolId: SCHOOL,
    createdAt: new Date(),
    legs: balanced(data.legs),
  };
  await db.collection<Entry>('feeEntries').insertOne(row, { session: tx });
  if (links.length)
    await db.collection<Allocation>('feeAllocations').insertMany(
      links.map((a) => ({
        ...a,
        _id: randomUUID(),
        schoolId: SCHOOL,
        studentId: row.studentId,
        eventId: row._id,
      })),
      { session: tx },
    );
  // Durable event, deliberately no external notification adapter or guardian data.
  await db.collection<{ _id: string; [key: string]: unknown }>('outboxEvents').insertOne(
    {
      _id: randomUUID(),
      schoolId: SCHOOL,
      kind: 'fee-posted',
      id: `fee-posted:${row._id}`,
      resourceId: row._id,
      state: 'PendingInternal',
      createdAt: new Date(),
      external: 'BlockedConfiguration',
    },
    { session: tx },
  );
  return row;
}
async function studentOwner(db: Store, studentId: string, tx?: Tx) {
  const row = await db
    .collection<RegistryRecord>('registryRecords')
    .findOne({ _id: studentId, schoolId: SCHOOL, 'data.kind': 'Student' }, { session: tx });
  if (!row || row.data.kind !== 'Student') throw notFound();
  return row.data.userId;
}
export async function proposePlan(context: Context, raw: unknown, key: string) {
  const payload = planInput.parse(raw);
  exact(payload.components.reduce((s, c) => s + BigInt(c.amount), 0n));
  return write(context, 'finance.prepare', key, { type: 'plan', payload }, async (db, tx, who) => {
    const row: Proposal = {
      _id: randomUUID(),
      schoolId: SCHOOL,
      version: 1,
      state: 'Pending',
      kind: 'FeePlan',
      payload,
      proposerId: who,
      createdAt: new Date(),
    };
    await db.collection<Proposal>('financeApprovals').insertOne(row, { session: tx });
    return { id: row._id, version: 1 };
  });
}
export async function chargeStudent(context: Context, raw: unknown, key: string) {
  const v = chargeInput.parse(raw);
  return write(context, 'finance.prepare', key, { type: 'charge', v }, async (db, tx, who) => {
    await reference(db, v.studentId, 'Student', tx);
    const enrollment = await db
      .collection<Enrollment>('enrollments')
      .findOne(
        { schoolId: SCHOOL, studentId: v.studentId, start: { $lte: v.date }, end: { $gt: v.date } },
        { session: tx },
      );
    if (!enrollment)
      fail(
        'Dated enrollment is required for a new charge. Historical accounts can still receive payments.',
      );
    const plan = await db
      .collection<Plan>('feePlans')
      .findOne(
        { _id: v.planId, schoolId: SCHOOL, start: { $lte: v.date }, end: { $gt: v.date } },
        { session: tx },
      );
    if (!plan) fail('An independently approved effective plan is required.');
    if (v.date > localDate()) fail('Future charges are not authorized by the synthetic policy.');
    const amount = exact(plan.components.reduce((s, c) => s + BigInt(c.amount), 0n));
    const e = await posted(db, tx, {
      studentId: v.studentId,
      kind: 'Charge',
      amount,
      actorId: who,
      date: v.date,
      due: v.due,
      period: v.period,
      planId: plan._id,
      reason: v.reason,
      legs: [
        { account: `Receivable:${v.studentId}`, delta: amount },
        { account: 'FeeRevenue', delta: exact(-BigInt(amount)) },
      ],
    });
    return { id: e._id, version: 1 };
  });
}
export async function payStudent(context: Context, raw: unknown, key: string) {
  const v = paymentInput.parse(raw);
  return write(context, 'finance.prepare', key, { type: 'payment', v }, async (db, tx, who) => {
    await studentOwner(db, v.studentId, tx);
    if (v.date > localDate()) fail('Future payment recording is blocked.');
    if (v.allocations.reduce((s, a) => s + BigInt(a.amount), 0n) !== BigInt(v.amount))
      fail(
        'Exact full allocation is required; synthetic overpayment/unallocated credit policy is Reject.',
      );
    const data = await feeData(db, v.studentId, tx);
    for (const a of v.allocations) {
      const charge = data.charges.find((c) => c._id === a.chargeId);
      if (!charge || BigInt(a.amount) > BigInt(charge.outstanding) || v.date < charge.date)
        fail(
          'Allocation must reference this account, follow billing date and not exceed its remaining charge.',
        );
      const plan = await db
        .collection<Plan>('feePlans')
        .findOne({ _id: charge.planId, schoolId: SCHOOL }, { session: tx });
      if (!plan?.paymentsAuthorized)
        fail('The approved source plan does not authorize payment recording.');
    }
    const e = await posted(
      db,
      tx,
      {
        studentId: v.studentId,
        kind: 'Payment',
        amount: v.amount,
        actorId: who,
        date: v.date,
        reference: v.reference,
        reason: v.reason,
        legs: [
          { account: 'Cash:LocalDemo', delta: v.amount },
          { account: `Receivable:${v.studentId}`, delta: exact(-BigInt(v.amount)) },
        ],
      },
      v.allocations,
    );
    const receipt: Receipt = {
      _id: randomUUID(),
      schoolId: SCHOOL,
      studentId: v.studentId,
      paymentId: e._id,
      number: `DEMO-R-${e._id.toUpperCase()}`,
      createdAt: new Date(),
    };
    await db.collection<Receipt>('feeReceipts').insertOne(receipt, { session: tx });
    return { id: e._id, version: 1, receiptId: receipt._id };
  });
}
export async function proposeAdjustment(context: Context, raw: unknown, key: string) {
  const payload = adjustmentInput.parse(raw);
  return write(
    context,
    'finance.prepare',
    key,
    { type: 'adjustment', payload },
    async (db, tx, who) => {
      await studentOwner(db, payload.studentId, tx);
      await validateAdjustment(db, payload, tx);
      const row: Proposal = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        version: 1,
        state: 'Pending',
        kind: 'FeeAdjustment',
        payload,
        proposerId: who,
        createdAt: new Date(),
      };
      await db.collection<Proposal>('financeApprovals').insertOne(row, { session: tx });
      return { id: row._id, version: 1 };
    },
  );
}
async function validateAdjustment(db: Store, v: Adjustment, tx: Tx) {
  const data = await feeData(db, v.studentId, tx);
  const isCredit = ['Concession', 'Scholarship', 'Adjustment'].includes(v.kind);
  if (isCredit) {
    const c = data.charges.find((c) => c._id === v.chargeId);
    if (v.originalId || !c || BigInt(c.outstanding) < BigInt(v.amount))
      fail('Credit must fit a specific outstanding charge. Negative balances are blocked.');
    return { data, original: undefined };
  }
  const original = data.events.find((e) => e._id === v.originalId);
  const kind = v.kind === 'Refund' ? 'Payment' : v.kind === 'VoidCharge' ? 'Charge' : 'Credit';
  if (
    v.chargeId ||
    !original ||
    original.kind !== kind ||
    original.amount !== v.amount ||
    data.reversed.has(original._id)
  )
    fail('A single linked full reversal of the matching original is required.');
  if (
    kind === 'Charge' &&
    data.charges.find((c) => c._id === original._id)?.outstanding !== original.amount
  )
    fail('Reverse allocated payments/credits before voiding a charge.');
  return { data, original };
}
export async function reviewFee(context: Context, id: string, raw: unknown, key: string) {
  z.uuid().parse(id);
  const v = reviewInput.parse(raw);
  return write(
    context,
    'finance.approve',
    key,
    { type: 'feeReview', id, v },
    async (db, tx, who) => {
      const q = await db
        .collection<Proposal>('financeApprovals')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!q) throw notFound();
      if (q.version !== v.version || q.state !== 'Pending')
        fail('The proposal changed or has already been decided.');
      let resultId: string | undefined;
      if (v.decision === 'Approved') {
        if (q.kind === 'FeePlan') {
          const p = planInput.parse(q.payload);
          const overlap = await db
            .collection<Plan>('feePlans')
            .findOne(
              { schoolId: SCHOOL, code: p.code, start: { $lt: p.end }, end: { $gt: p.start } },
              { session: tx },
            );
          if (overlap)
            fail(
              'Effective versions of one plan cannot overlap. Propose a future non-overlapping version.',
            );
          const versions = await db
            .collection<Plan>('feePlans')
            .countDocuments({ schoolId: SCHOOL, code: p.code }, { session: tx });
          resultId = randomUUID();
          const { reason: ignored, ...fields } = p;
          void ignored;
          await db.collection<Plan>('feePlans').insertOne(
            {
              ...fields,
              _id: resultId,
              schoolId: SCHOOL,
              version: versions + 1,
              proposerId: q.proposerId,
              approverId: who,
              approvalId: q._id,
              createdAt: new Date(),
            },
            { session: tx },
          );
        } else {
          const p = adjustmentInput.parse(q.payload),
            { original } = await validateAdjustment(db, p, tx);
          const e = await posted(
            db,
            tx,
            {
              studentId: p.studentId,
              kind: original ? (p.kind as 'Refund' | 'VoidCharge' | 'ReverseCredit') : 'Credit',
              amount: p.amount,
              actorId: who,
              date: localDate(),
              reason: v.reason,
              approvalId: id,
              creditKind: p.kind,
              ...(original ? { originalId: original._id } : {}),
              legs: original
                ? original.legs.map((l) => ({ ...l, delta: exact(-BigInt(l.delta)) }))
                : [
                    { account: 'FeeWaivers', delta: p.amount },
                    { account: `Receivable:${p.studentId}`, delta: exact(-BigInt(p.amount)) },
                  ],
            },
            original ? [] : [{ chargeId: p.chargeId!, amount: p.amount }],
          );
          resultId = e._id;
        }
      }
      const after = {
        ...q,
        version: q.version + 1,
        state: v.decision,
        reviewerId: who,
        reason: v.reason,
        decidedAt: new Date(),
        ...(resultId ? { resultId } : {}),
      };
      await db
        .collection<Proposal>('financeApprovals')
        .replaceOne({ _id: id, version: v.version, state: 'Pending' }, after, { session: tx });
      await change(db, tx, who, id, v.reason, q, after);
      return { id, version: after.version, ...(resultId ? { resultId } : {}) };
    },
    async (db, tx) => {
      const q = await db
        .collection<Proposal>('financeApprovals')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!q) throw notFound();
      return { ...resource(id), proposerId: q.proposerId };
    },
  );
}
export async function feeView(context: Context, raw: unknown = {}) {
  const v = filters.parse(raw),
    db = await database(),
    a = await actor(context, db);
  if (isPrincipal(a.assignments)) throw new AppError('FORBIDDEN', 403);
  const office = a.assignments.some((r) =>
    r.grants.some((g) => g.action === 'fees.read' && ['school', 'office'].includes(g.scope)),
  );
  let studentId = v.studentId;
  if (!office) {
    const person = await db
      .collection<RegistryRecord>('registryRecords')
      .findOne({ schoolId: SCHOOL, 'data.kind': 'Student', 'data.userId': a.user._id });
    if (!person || (studentId && studentId !== person._id)) throw notFound();
    studentId = person._id;
  }
  await authorize(
    context,
    'fees.read',
    resource(studentId ?? SCHOOL, studentId ? await studentOwner(db, studentId) : undefined),
  );
  const plans = office
    ? await db
        .collection<Plan>('feePlans')
        .find({ schoolId: SCHOOL })
        .sort({ createdAt: -1, _id: 1 })
        .skip((v.planPage - 1) * 50)
        .limit(50)
        .toArray()
    : [];
  const approvals = office
    ? await db
        .collection<Proposal>('financeApprovals')
        .find({ schoolId: SCHOOL })
        .sort({ createdAt: -1 })
        .skip((v.approvalPage - 1) * 50)
        .limit(50)
        .toArray()
    : [];
  const literal = v.studentSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    peopleFilter = {
      schoolId: SCHOOL,
      'data.kind': 'Student',
      ...(literal
        ? {
            $or: [
              { _id: { $regex: literal, $options: 'i' } },
              { 'data.code': { $regex: literal, $options: 'i' } },
              { 'data.name': { $regex: literal, $options: 'i' } },
            ],
          }
        : {}),
    };
  const people = office
    ? await db
        .collection<RegistryRecord>('registryRecords')
        .find(peopleFilter)
        .sort({ 'data.code': 1, _id: 1 })
        .skip((v.studentPage - 1) * 50)
        .limit(50)
        .toArray()
    : [];
  const catalog = office
    ? {
        students: {
          page: v.studentPage,
          total: await db
            .collection<RegistryRecord>('registryRecords')
            .countDocuments(peopleFilter),
        },
        plans: {
          page: v.planPage,
          total: await db.collection('feePlans').countDocuments({ schoolId: SCHOOL }),
        },
        approvals: {
          page: v.approvalPage,
          total: await db.collection('financeApprovals').countDocuments({ schoolId: SCHOOL }),
        },
      }
    : null;
  if (office && studentId && !people.some((p) => p._id === studentId)) {
    const chosen = await db
      .collection<RegistryRecord>('registryRecords')
      .findOne({ _id: studentId, schoolId: SCHOOL, 'data.kind': 'Student' });
    if (!chosen) throw notFound();
    people.push(chosen);
  }
  const ids = studentId ? [studentId] : people.map((p) => p._id),
    accounts: {
      studentId: string;
      name: string;
      charges: {
        id: string;
        amount: string;
        outstanding: string;
        date: string;
        due: string;
        period: string;
        planId: string;
        voided: boolean;
      }[];
      entries: {
        id: string;
        kind: Entry['kind'];
        amount: string;
        date: string;
        originalId?: string;
      }[];
      receipts: { id: string; number: string; paymentId: string; reversed: boolean }[];
      totals: Record<
        'billed' | 'voided' | 'collected' | 'refunded' | 'waived' | 'outstanding' | 'overdue',
        string
      >;
    }[] = [];
  for (const id of ids) {
    const d = await feeData(db, id),
      charges = d.charges.filter((c) => (!v.from || c.due! >= v.from) && (!v.to || c.due! <= v.to));
    const chargeIds = new Set(charges.map((c) => c._id)),
      related = new Set(
        d.allocations.filter((x) => chargeIds.has(x.chargeId)).map((x) => x.eventId),
      );
    const entries = d.events.filter(
      (e) =>
        chargeIds.has(e._id) ||
        related.has(e._id) ||
        (e.originalId && (chargeIds.has(e.originalId) || related.has(e.originalId))),
    );
    const sum = (kind: Entry['kind']) =>
      entries
        .filter((e) => e.kind === kind)
        .reduce((s, e) => {
          if (
            kind === 'Payment' ||
            kind === 'Credit' ||
            kind === 'Refund' ||
            kind === 'ReverseCredit'
          ) {
            const origin = e.originalId ?? e._id;
            return (
              s +
              d.allocations
                .filter((x) => x.eventId === origin && chargeIds.has(x.chargeId))
                .reduce((n, x) => n + BigInt(x.amount), 0n)
            );
          }
          return s + BigInt(e.amount);
        }, 0n);
    const billed = sum('Charge'),
      voided = sum('VoidCharge'),
      collected = sum('Payment'),
      refunded = sum('Refund'),
      waived = sum('Credit') - sum('ReverseCredit'),
      outstanding = charges.reduce((s, c) => s + BigInt(c.outstanding), 0n);
    if (billed - voided - collected + refunded - waived !== outstanding)
      fail('Ledger reconciliation failed.');
    const receipts = await db
      .collection<Receipt>('feeReceipts')
      .find({
        schoolId: SCHOOL,
        studentId: id,
        paymentId: { $in: entries.filter((e) => e.kind === 'Payment').map((e) => e._id) },
      })
      .limit(2001)
      .toArray();
    if (receipts.length > 2000) fail('Receipt history needs pagination.');
    accounts.push({
      studentId: id,
      name: people.find((p) => p._id === id)?.data.name ?? 'Own fee account',
      charges: charges.map((c) => ({
        id: c._id,
        amount: c.amount,
        outstanding: c.outstanding,
        date: c.date,
        due: c.due!,
        period: c.period!,
        planId: c.planId!,
        voided: c.voided,
      })),
      entries: entries.map((e) => ({
        id: e._id,
        kind: e.kind,
        amount: e.amount,
        date: e.date,
        originalId: e.originalId,
      })),
      receipts: receipts.map((r) => ({
        id: r._id,
        number: r.number,
        paymentId: r.paymentId,
        reversed: d.reversed.has(r.paymentId),
      })),
      totals: {
        billed: exact(billed),
        voided: exact(voided),
        collected: exact(collected),
        refunded: exact(refunded),
        waived: exact(waived),
        outstanding: exact(outstanding),
        overdue: exact(
          charges
            .filter((c) => c.due! < localDate())
            .reduce((s, c) => s + BigInt(c.outstanding), 0n),
        ),
      },
    });
  }
  const totals = Object.fromEntries(
    ['billed', 'voided', 'collected', 'refunded', 'waived', 'outstanding', 'overdue'].map((k) => [
      k,
      exact(accounts.reduce((s, a) => s + BigInt(a.totals[k as keyof typeof a.totals]), 0n)),
    ]),
  );
  const current = await actor(context, db);
  if (current.needsMfa || JSON.stringify(current.assignments) !== JSON.stringify(a.assignments))
    throw new AppError('AUTHORIZATION_CHANGED', 409);
  return {
    syntheticOnly: true,
    office,
    catalog,
    plans,
    approvals,
    students: people.map((p) => ({ id: p._id, name: p.data.name })),
    accounts,
    totals,
    basis:
      'Due-date charge cohort; collected/refunded are lifetime allocations to this cohort. Gross billed and gross cash are shown separately. No opening balances or unallocated credit.' +
      (office
        ? ' Totals cover only the selected account or displayed student page, not school-wide totals. Search or use the account pages; The school-wide financial summary requires a separate Owner assignment.'
        : ''),
  };
}
export async function feeReceipt(context: Context, id: string) {
  z.uuid().parse(id);
  const db = await database();
  if (isPrincipal((await actor(context, db)).assignments)) throw new AppError('FORBIDDEN', 403);
  const r = await db.collection<Receipt>('feeReceipts').findOne({ _id: id, schoolId: SCHOOL });
  if (!r) throw notFound();
  await authorize(context, 'fees.read', resource(id, await studentOwner(db, r.studentId)));
  const d = await feeData(db, r.studentId),
    e = d.events.find((e) => e._id === r.paymentId);
  if (!e) fail('Receipt source missing.');
  await authorize(context, 'fees.read', resource(id, await studentOwner(db, r.studentId)));
  return `SYNTHETIC LOCAL RECEIPT — NOT INSTITUTIONAL PAY ADVICE\n${r.number}\nDate: ${e.date} (Asia/Karachi local date)\nAmount: ${pkr(e.amount)}\nStatus: ${d.reversed.has(e._id) ? 'Refunded / reversed' : 'Recorded payment'}\n${d.allocations
    .filter((a) => a.eventId === e._id)
    .map((a) => `Charge ${a.chargeId}: ${pkr(a.amount)}`)
    .join('\n')}\n`;
}

export async function paymentStatus(context: Context, raw: unknown) {
  const q = statusFilters.parse(raw);
  const target = { ...resource(q.studentId), effectiveDate: q.period };
  await authorize(context, 'fees.status.read', target);
  const status = await transaction(async (db, tx): Promise<PaymentStatus> => {
    await authorize(context, 'fees.status.read', target, { db, tx });
    const student = await db
      .collection<RegistryRecord>('registryRecords')
      .findOne(
        { _id: q.studentId, schoolId: SCHOOL, 'data.kind': 'Student', active: true },
        { session: tx, projection: { _id: 1 } },
      );
    const enrollment =
      student &&
      (await db.collection<Enrollment>('enrollments').findOne(
        {
          schoolId: SCHOOL,
          studentId: q.studentId,
          start: { $lte: q.period },
          end: { $gt: q.period },
        },
        { session: tx, projection: { _id: 1 } },
      ));
    if (!enrollment) throw notFound();

    const ledger = await feeData(db, q.studentId, tx).catch((error: unknown) => {
      if (error instanceof AppError && error.code === 'FINANCIAL_CONFLICT')
        throw new AppError('PAYMENT_STATUS_UNAVAILABLE', 409);
      throw error;
    });
    const charges = ledger.charges.filter((charge) => charge.period === q.period && !charge.voided);
    if (!charges.length) return 'NoCharge';
    const chargeIds = new Set(charges.map((charge) => charge._id));
    const paymentIds = new Set(
      ledger.events.filter((event) => event.kind === 'Payment').map((event) => event._id),
    );
    const active = ledger.allocations.filter(
      (allocation) =>
        chargeIds.has(allocation.chargeId) && !ledger.reversed.has(allocation.eventId),
    );
    if (charges.every((charge) => BigInt(charge.outstanding) === 0n))
      return active.some((allocation) => !paymentIds.has(allocation.eventId))
        ? 'SettledByCredit'
        : 'Paid';
    return active.some((allocation) => paymentIds.has(allocation.eventId)) ? 'Partial' : 'Unpaid';
  });
  await authorize(context, 'fees.status.read', target);
  return { studentId: q.studentId, period: q.period, status };
}
