import { signedFinanceOwner } from '../finance-owner-fixture';
import { beforeAll, afterAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/fees/[...segments]/route';
import { database, connection, transaction } from '@/server/db';
import { actor } from '@/server/identity/policy';
import { csrf } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import { SCHOOL } from '@/server/identity/types';
import {
  proposePlan,
  chargeStudent,
  payStudent,
  proposeAdjustment,
  reviewFee,
  feeView,
  feeReceipt,
} from '@/server/fees/service';
import type { Entry, Proposal } from '@/server/fees/schema';
import {
  signedIdentity,
  guardTestDatabase,
  makeIdentity,
  beginIdentityFixtureBatch,
} from '../fixtures';
import { academicFixture } from '../registry-fixtures';
import { login } from '@/server/identity/auth';
import { transitionEnrollment } from '@/server/registry/service';
import type { Enrollment } from '@/server/registry/schema';
let clerk: Awaited<ReturnType<typeof signedIdentity>>,
  admin: typeof clerk,
  approver: typeof clerk,
  student: Awaited<ReturnType<typeof login>>,
  other: typeof clerk,
  teacher: typeof clerk,
  f: Awaited<ReturnType<typeof academicFixture>>,
  planId: string,
  chargeId: string,
  receiptId: string,
  paymentId: string;
const key = () => randomUUID(),
  reason = 'Synthetic fee acceptance evidence',
  prefix = key().slice(0, 8).toUpperCase();
const plan = (code = `DEMO-FEE-${prefix}`) => ({
  code,
  name: 'Synthetic Fee Plan',
  start: '2026-01-01',
  end: '2027-01-01',
  components: [
    { label: 'Synthetic Tuition', amount: '100000' },
    { label: 'Synthetic Lab', amount: '10000' },
  ],
  syntheticOnly: true,
  paymentsAuthorized: true,
  reason,
});
beforeAll(async () => {
  await guardTestDatabase();
  await beginIdentityFixtureBatch();
  clerk = await signedIdentity('Clerk');
  admin = await signedIdentity('Principal');
  approver = await signedFinanceOwner(['finance.approve']);
  other = await signedIdentity('Student');
  teacher = await signedIdentity('Teacher');
  const a = await makeIdentity('Student'),
    b = await makeIdentity('Student'),
    t = await makeIdentity('Teacher');
  f = await academicFixture(admin.context, { a: a.id, b: b.id, teacher: t.id });
  student = await login(a.email, a.password, key());
});
afterAll(async () => {
  await (await connection()).close();
});
it('keeps fee plan pending until independent Owner approval and rejects self-review', async () => {
  const both = await signedFinanceOwner(['finance.approve']),
    q = await proposePlan(both.context, plan(`DEMO-SELF-${prefix}`), key());
  await expect(
    reviewFee(both.context, q.id, { version: 1, decision: 'Approved', reason }, key()),
  ).rejects.toMatchObject({ code: 'SELF_APPROVAL_DENIED' });
  const proposed = await proposePlan(clerk.context, plan(), key());
  await expect(
    chargeStudent(
      clerk.context,
      {
        studentId: f.studentA,
        planId: proposed.id,
        date: '2026-04-01',
        due: '2026-04-10',
        period: '2026-04-01',
        reason,
      },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  const r = await reviewFee(
    approver.context,
    proposed.id,
    { version: 1, decision: 'Approved', reason },
    key(),
  );
  planId = r.resultId!;
  await expect(
    reviewFee(clerk.context, q.id, { version: 1, decision: 'Approved', reason }, key()),
  ).rejects.toMatchObject({ status: 403 });
});
it('posts one dated charge with immutable historical components and rejects future/unenrolled charges', async () => {
  const input = {
      studentId: f.studentA,
      planId,
      date: '2026-04-01',
      due: '2026-04-10',
      period: '2026-04-01',
      reason,
    },
    k = key();
  const [a, b] = await Promise.all([
    chargeStudent(clerk.context, input, k),
    chargeStudent(clerk.context, input, k),
  ]);
  expect(a).toEqual(b);
  chargeId = a.id;
  await expect(chargeStudent(teacher.context, input, key())).rejects.toMatchObject({ status: 403 });
  await expect(
    chargeStudent(clerk.context, { ...input, date: '2028-01-01' }, key()),
  ).rejects.toThrow();
  await expect(
    chargeStudent(clerk.context, { ...input, studentId: key() }, key()),
  ).rejects.toThrow();
  const db = await database();
  expect((await db.collection<Entry>('feeEntries').findOne({ _id: chargeId }))?.amount).toBe(
    '110000',
  );
});
it('posts partial payment and receipt exactly once under concurrent retries', async () => {
  const input = {
      studentId: f.studentA,
      date: '2026-04-02',
      reference: `DEMO-PAY-${prefix}`,
      amount: '40000',
      allocations: [{ chargeId, amount: '40000' }],
      reason,
    },
    k = key();
  const [a, b] = await Promise.all([
    payStudent(clerk.context, input, k),
    payStudent(clerk.context, input, k),
  ]);
  expect(a).toEqual(b);
  receiptId = a.receiptId;
  paymentId = a.id;
  expect((await feeView(student.context)).totals.outstanding).toBe('70000');
  await expect(payStudent(clerk.context, input, key())).rejects.toMatchObject({ code: 11000 });
  await expect(payStudent(clerk.context, { ...input, amount: '40001' }, k)).rejects.toMatchObject({
    code: 'IDEMPOTENCY_CONFLICT',
  });
});
it('makes approved concession effective once and rejects overpayment or negative balance', async () => {
  const q = await proposeAdjustment(
    clerk.context,
    { studentId: f.studentA, chargeId, kind: 'Concession', amount: '10000', reason },
    key(),
  );
  expect((await feeView(student.context)).totals.outstanding).toBe('70000');
  const k = key(),
    v = { version: 1, decision: 'Approved', reason };
  const [a, b] = await Promise.all([
    reviewFee(approver.context, q.id, v, k),
    reviewFee(approver.context, q.id, v, k),
  ]);
  expect(a).toEqual(b);
  expect((await feeView(student.context)).totals).toMatchObject({
    billed: '110000',
    collected: '40000',
    waived: '10000',
    outstanding: '60000',
  });
  await expect(
    proposeAdjustment(
      clerk.context,
      { studentId: f.studentA, chargeId, kind: 'Scholarship', amount: '60001', reason },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  await expect(
    payStudent(
      clerk.context,
      {
        studentId: f.studentA,
        date: '2026-04-03',
        reference: `DEMO-OVER-${prefix}`,
        amount: '60001',
        allocations: [{ chargeId, amount: '60001' }],
        reason,
      },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
});
it('resolves simultaneous distinct payment submissions without overallocating', async () => {
  const input = {
    studentId: f.studentA,
    date: '2026-04-03',
    reference: `DEMO-RACE-A-${prefix}`,
    amount: '50000',
    allocations: [{ chargeId, amount: '50000' }],
    reason,
  };
  const outcomes = await Promise.allSettled([
    payStudent(clerk.context, input, key()),
    payStudent(clerk.context, { ...input, reference: `DEMO-RACE-B-${prefix}` }, key()),
  ]);
  expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
  expect((await feeView(student.context)).totals.outstanding).toBe('10000');
});
it('refund is independently approved full linked reversal preserving original receipt', async () => {
  const q = await proposeAdjustment(
    clerk.context,
    { studentId: f.studentA, originalId: paymentId, kind: 'Refund', amount: '40000', reason },
    key(),
  );
  await reviewFee(approver.context, q.id, { version: 1, decision: 'Approved', reason }, key());
  expect((await feeView(student.context)).totals).toMatchObject({
    collected: '90000',
    refunded: '40000',
    outstanding: '50000',
  });
  expect(await feeReceipt(student.context, receiptId)).toContain('Refunded / reversed');
  await expect(
    proposeAdjustment(
      clerk.context,
      { studentId: f.studentA, originalId: paymentId, kind: 'Refund', amount: '40000', reason },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
});
it('due cohort reports reconcile partial allocations and own receipts are isolated', async () => {
  expect(
    (await feeView(clerk.context, { studentId: f.studentA, from: '2026-04-10', to: '2026-04-10' }))
      .totals.outstanding,
  ).toBe('50000');
  expect((await feeView(student.context, { from: '2026-05-01' })).totals.billed).toBe('0');
  await expect(feeView(other.context, { studentId: f.studentA })).rejects.toMatchObject({
    status: 404,
  });
  await expect(feeReceipt(other.context, receiptId)).rejects.toMatchObject({ status: 403 });
  await expect(feeReceipt(teacher.context, receiptId)).rejects.toMatchObject({ status: 403 });
});
it('reverses credit and unallocated charge through approved linked events without overwriting history', async () => {
  const db = await database(),
    credit = await db
      .collection<Entry>('feeEntries')
      .findOne({ schoolId: SCHOOL, studentId: f.studentA, kind: 'Credit' });
  const q = await proposeAdjustment(
    clerk.context,
    {
      studentId: f.studentA,
      originalId: credit!._id,
      kind: 'ReverseCredit',
      amount: '10000',
      reason,
    },
    key(),
  );
  await reviewFee(approver.context, q.id, { version: 1, decision: 'Approved', reason }, key());
  expect((await feeView(student.context)).totals).toMatchObject({
    waived: '0',
    outstanding: '60000',
  });
  const c = await chargeStudent(
    clerk.context,
    {
      studentId: f.studentA,
      planId,
      date: '2026-05-01',
      due: '2026-05-10',
      period: '2026-05-01',
      reason,
    },
    key(),
  );
  const v = await proposeAdjustment(
    clerk.context,
    { studentId: f.studentA, originalId: c.id, kind: 'VoidCharge', amount: '110000', reason },
    key(),
  );
  await reviewFee(approver.context, v.id, { version: 1, decision: 'Approved', reason }, key());
  expect((await feeView(student.context)).totals).toMatchObject({
    billed: '220000',
    voided: '110000',
    outstanding: '60000',
  });
  expect((await db.collection<Entry>('feeEntries').findOne({ _id: c.id }))?.amount).toBe('110000');
});
it('preserves historical prices across approved future versions and blocks overlapping effective plans', async () => {
  const code = `DEMO-VERSION-${prefix}`;
  const first = await proposePlan(clerk.context, { ...plan(code), end: '2026-07-01' }, key());
  const a = await reviewFee(
    approver.context,
    first.id,
    { version: 1, decision: 'Approved', reason },
    key(),
  );
  const second = await proposePlan(
    clerk.context,
    {
      ...plan(code),
      start: '2026-07-01',
      components: [{ label: 'Synthetic Revised Tuition', amount: '120000' }],
    },
    key(),
  );
  const b = await reviewFee(
    approver.context,
    second.id,
    { version: 1, decision: 'Approved', reason },
    key(),
  );
  const old = await chargeStudent(
    clerk.context,
    {
      studentId: f.studentA,
      planId: a.resultId,
      date: '2026-06-01',
      due: '2026-06-10',
      period: '2026-06-01',
      reason,
    },
    key(),
  );
  const recent = await chargeStudent(
    clerk.context,
    {
      studentId: f.studentA,
      planId: b.resultId,
      date: '2026-08-01',
      due: '2026-08-10',
      period: '2026-08-01',
      reason,
    },
    key(),
  );
  const db = await database();
  expect((await db.collection<Entry>('feeEntries').findOne({ _id: old.id }))?.amount).toBe(
    '110000',
  );
  expect((await db.collection<Entry>('feeEntries').findOne({ _id: recent.id }))?.amount).toBe(
    '120000',
  );
  const overlapping = await proposePlan(clerk.context, plan(code), key());
  await expect(
    reviewFee(
      approver.context,
      overlapping.id,
      { version: 1, decision: 'Approved', reason },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
});
it('withdrawal blocks new charges while existing receivables remain payable without automatic proration', async () => {
  const db = await database(),
    enrollment = await db
      .collection<Enrollment>('enrollments')
      .findOne({ schoolId: SCHOOL, studentId: f.studentA, state: 'Active' });
  await transitionEnrollment(
    admin.context,
    enrollment!._id,
    { expectedVersion: enrollment!.version, date: '2026-09-01', state: 'Withdrawn', reason },
    key(),
  );
  await expect(
    chargeStudent(
      clerk.context,
      {
        studentId: f.studentA,
        planId,
        date: '2026-10-01',
        due: '2026-10-10',
        period: '2026-10-01',
        reason,
      },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  const before = (await feeView(student.context)).totals.outstanding;
  await payStudent(
    clerk.context,
    {
      studentId: f.studentA,
      date: '2026-10-01',
      reference: `DEMO-WITHDRAWN-${prefix}`,
      amount: '1000',
      allocations: [{ chargeId, amount: '1000' }],
      reason,
    },
    key(),
  );
  expect(BigInt((await feeView(student.context)).totals.outstanding)).toBe(BigInt(before) - 1000n);
});
it('rejects updates and deletes of financial source records with actual runtime DB credentials', async () => {
  const db = await database();
  for (const name of ['feeEntries', 'feePlans', 'feeAllocations', 'feeReceipts']) {
    await expect(
      db.collection(name).updateOne({ schoolId: SCHOOL }, { $set: { amount: '1' } }),
    ).rejects.toMatchObject({ code: 13 });
    await expect(db.collection(name).deleteOne({ schoolId: SCHOOL })).rejects.toMatchObject({
      code: 13,
    });
  }
});
it('rolls back a simulated failure after posting without retaining a financial event', async () => {
  const id = key();
  await expect(
    transaction(async (db, tx) => {
      await db.collection<Entry>('feeEntries').insertOne(
        {
          _id: id,
          schoolId: SCHOOL,
          studentId: f.studentA,
          kind: 'Credit',
          amount: '1',
          actorId: clerk.id,
          date: '2026-04-10',
          createdAt: new Date(),
          reason,
          legs: [
            { account: 'FeeWaivers', delta: '1' },
            { account: 'AR', delta: '-1' },
          ],
        },
        { session: tx },
      );
      throw Error('Synthetic failure after insert');
    }),
  ).rejects.toThrow('Synthetic failure');
  expect(await (await database()).collection<Entry>('feeEntries').findOne({ _id: id })).toBeNull();
});
it('pages retained office catalogues, treats search literally and preserves own-account isolation', async () => {
  const db = await database(),
    before = await db
      .collection('registryRecords')
      .countDocuments({ schoolId: SCHOOL, 'data.kind': 'Student' }),
    first = await feeView(clerk.context),
    second = await feeView(clerk.context, { studentPage: 2 }),
    focused = await feeView(clerk.context, { studentId: f.studentA }),
    searched = await feeView(clerk.context, { studentSearch: f.studentA }),
    literal = await feeView(clerk.context, { studentSearch: '.*' }),
    own = await feeView(student.context, { studentSearch: '.*', studentPage: 9999 });
  expect(first.catalog?.students.total).toBe(before);
  expect(first.students.length).toBeLessThanOrEqual(50);
  expect(second.students.length).toBeLessThanOrEqual(50);
  expect(second.students.every((p) => !first.students.some((q) => q.id === p.id))).toBe(true);
  expect(focused.accounts.map((p) => p.studentId)).toEqual([f.studentA]);
  expect(searched.students.map((p) => p.id)).toEqual([f.studentA]);
  expect(literal.students).toEqual([]);
  expect(own.catalog).toBeNull();
  expect(own.students).toEqual([]);
  expect(own.accounts.map((p) => p.studentId)).toEqual([f.studentA]);
  await expect(feeView(student.context, { studentId: f.studentB })).rejects.toMatchObject({
    status: 404,
  });
  expect(
    await db
      .collection('registryRecords')
      .countDocuments({ schoolId: SCHOOL, 'data.kind': 'Student' }),
  ).toBe(before);
});
it('validates invalid dates, origins, CSRF and anonymous API reads', async () => {
  async function api(path: string, body?: unknown, valid = true) {
    return (body ? POST : GET)(
      new NextRequest(`https://127.0.0.2:3443/api/fees/${path}`, {
        method: body ? 'POST' : 'GET',
        headers: {
          ...(valid
            ? {
                cookie: `${cookieName()}=${clerk.token}`,
                origin: 'https://127.0.0.2:3443',
                'x-csrf-token': csrf(clerk.context),
              }
            : {}),
          'content-type': 'application/json',
          'idempotency-key': key(),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }),
      { params: Promise.resolve({ segments: path.split('/') }) },
    );
  }
  expect((await api('view', undefined, false)).status).toBe(401);
  expect((await api('plans', plan(), false)).status).toBe(401);
  expect((await api('plans', { ...plan(), start: '2026-02-30' })).status).toBe(400);
  const db = await database(),
    who = await actor(student.context);
  expect(who.user._id).not.toBe(clerk.id);
  expect(
    (
      await db
        .collection<Proposal>('financeApprovals')
        .find({ schoolId: SCHOOL, kind: 'FeePlan', 'payload.code': plan().code })
        .toArray()
    ).length,
  ).toBe(1);
});
