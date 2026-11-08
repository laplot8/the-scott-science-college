import { signedFinanceOwner } from '../finance-owner-fixture';
import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/payroll/[...segments]/route';
import { database, connection } from '@/server/db';
import { login, csrf } from '@/server/identity/auth';
import { actor, localDate } from '@/server/identity/policy';
import { cookieName } from '@/server/identity/cookies';
import { SCHOOL } from '@/server/identity/types';
import { signedIdentity, guardTestDatabase, beginIdentityFixtureBatch } from '../fixtures';
import { payrollFixture } from '../payroll-fixtures';
import {
  proposeContract,
  proposeSalaryAdjustment,
  reviewSalaryProposal,
  preparePayroll,
  transitionPayroll,
  reviewPayroll,
  payPayroll,
  payrollView,
  payslip,
} from '@/server/payroll/service';
import {
  assignReplacement,
  replacementView,
  replacementTransition,
} from '@/server/payroll/replacements';
import {
  proposeExpense,
  reviewExpense,
  payExpense,
  proposeExpenseReversal,
  expenseView,
  financialSummary,
} from '@/server/payroll/expenses';
import { uploadExpenseFile, scanExpenseFile, downloadExpenseFile } from '@/server/payroll/files';
import { requestEmployeeCorrection, reviewEmployeeCorrection } from '@/server/attendance/service';
import { inbox, markRead } from '@/server/communications/service';
import { createDraft, publishDraft } from '@/server/scheduling/service';
import type { Occurrence } from '@/server/scheduling/schema';
import type { PayrollRun, PayrollLine, PayEvent } from '@/server/payroll/schema';

// Use the business date of the payroll scenario. Session and MFA clocks stay real.
vi.mock('@/server/identity/policy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/server/identity/policy')>()),
  localDate: () => '2026-10-20',
}));

let admin: Awaited<ReturnType<typeof signedIdentity>>,
  reviewer: typeof admin,
  financeOwner: typeof admin,
  secondFinanceOwner: typeof admin,
  clerk: typeof admin,
  student: typeof admin,
  outsider: typeof admin,
  staff: Awaited<ReturnType<typeof login>>,
  free: typeof staff,
  f: Awaited<ReturnType<typeof payrollFixture>>,
  runId: string,
  lineId: string,
  replacementId: string,
  expenseId: string,
  fileId: string;
const key = () => randomUUID(),
  reason = 'Synthetic payroll acceptance',
  prefix = key().slice(0, 8).toUpperCase();
const contract = (
  personId: string,
  start = '2026-09-01',
  end = '2026-10-01',
  workDates = ['2026-09-30'],
) => ({
  personId,
  start,
  end,
  base: '10000000',
  allowances: '100000',
  fixedDeduction: '10000',
  attendanceRule: 'PerAbsentDay',
  absentDayDeduction: '1000',
  extraLectureRate: '50000',
  workDates,
  syntheticOnly: true,
  reason,
});
const approve = async (id: string, version = 1) =>
  reviewSalaryProposal(financeOwner.context, id, { version, decision: 'Approved', reason }, key());
beforeAll(async () => {
  await guardTestDatabase();
  await beginIdentityFixtureBatch();
  admin = await signedIdentity('Principal');
  reviewer = await signedIdentity('Principal');
  financeOwner = await signedFinanceOwner();
  secondFinanceOwner = await signedFinanceOwner(['expense.review']);
  clerk = await signedIdentity('Clerk');
  student = await signedIdentity('Student');
  outsider = await signedIdentity('Teacher');
  f = await payrollFixture(admin.context, clerk.context);
  staff = await login(f.staffLogin.email, f.staffLogin.password, key());
  free = await login(f.freeLogin.email, f.freeLogin.password, key());
});
afterAll(async () => {
  await (await connection()).close();
});
it('keeps contract unapproved, denies self-review and blocks payroll with unresolved policy', async () => {
  const q = await proposeContract(clerk.context, contract(f.staffId), key());
  const r = await preparePayroll(
    clerk.context,
    { start: '2026-09-01', end: '2026-10-01', personIds: [f.staffId], reason },
    key(),
  );
  expect((await payrollView(clerk.context)).runs.find((x) => x._id === r.id)?.lines[0].status).toBe(
    'PolicyPending',
  );
  await expect(
    transitionPayroll(clerk.context, r.id, 'submit', { version: 1, reason }, key()),
  ).rejects.toMatchObject({ status: 409 });
  const self = await proposeContract(
    financeOwner.context,
    contract(f.free, '2026-11-01', '2026-12-01', ['2026-11-02']),
    key(),
  );
  await expect(
    reviewSalaryProposal(
      financeOwner.context,
      self.id,
      { version: 1, decision: 'Approved', reason },
      key(),
    ),
  ).rejects.toMatchObject({ code: 'SELF_APPROVAL_DENIED' });
  await expect(
    reviewSalaryProposal(clerk.context, q.id, { version: 1, decision: 'Approved', reason }, key()),
  ).rejects.toMatchObject({ status: 403 });
  await approve(q.id);
});
it('prepares a durable verified attendance salary preview and has no effects from pending adjustment', async () => {
  const q = await proposeSalaryAdjustment(
    clerk.context,
    { personId: f.staffId, periodStart: '2026-09-01', kind: 'Bonus', amount: '2000', reason },
    key(),
  );
  const r = await preparePayroll(
    clerk.context,
    { start: '2026-09-01', end: '2026-10-01', personIds: [f.staffId], reason },
    key(),
  );
  runId = r.id;
  let line = (await payrollView(clerk.context)).runs.find((x) => x._id === runId)!.lines[0];
  expect(line).toMatchObject({
    status: 'Ready',
    total: '10090000',
    extraBonus: '0',
    adjustments: '0',
  });
  expect(line.attendance[0]).toMatchObject({
    id: f.staffAttendanceId,
    version: 2,
    status: 'Present',
  });
  await approve(q.id);
  await transitionPayroll(clerk.context, runId, 'refresh', { version: 1, reason }, key());
  line = (await payrollView(clerk.context)).runs.find((x) => x._id === runId)!.lines[0];
  expect(line.total).toBe('10092000');
});
it('rejects stale attendance after submission and returns and refreshes before independent approval', async () => {
  await transitionPayroll(clerk.context, runId, 'submit', { version: 2, reason }, key());
  const correction = await requestEmployeeCorrection(
    clerk.context,
    f.staffAttendanceId,
    { expectedVersion: 2, status: 'Absent', reason },
    key(),
  );
  await reviewEmployeeCorrection(
    admin.context,
    correction.id,
    { expectedVersion: 1, decision: 'Approved', reason },
    key(),
  );
  await expect(
    reviewPayroll(financeOwner.context, runId, { version: 3, decision: 'Approved', reason }, key()),
  ).rejects.toMatchObject({ status: 409 });
  await reviewPayroll(
    financeOwner.context,
    runId,
    { version: 3, decision: 'Returned', reason },
    key(),
  );
  await transitionPayroll(clerk.context, runId, 'refresh', { version: 4, reason }, key());
  const r = (await payrollView(clerk.context)).runs.find((x) => x._id === runId)!;
  expect(r.lines[0]).toMatchObject({ total: '10091000', deductions: '11000' });
  expect(r.lines[0].attendance[0].version).toBe(3);
  await transitionPayroll(clerk.context, runId, 'submit', { version: 5, reason }, key());
});
it('serializes concurrent approvals, persists immutable approved line and prevents duplicate employee period', async () => {
  const v = { version: 6, decision: 'Approved', reason },
    k = key();
  const [a, b] = await Promise.all([
    reviewPayroll(financeOwner.context, runId, v, k),
    reviewPayroll(financeOwner.context, runId, v, k),
  ]);
  expect(a).toEqual(b);
  const db = await database(),
    line = await db.collection<PayrollLine>('payrollLines').findOne({ runId, personId: f.staffId });
  lineId = line!._id;
  const duplicate = await preparePayroll(
    clerk.context,
    { start: '2026-09-01', end: '2026-10-01', personIds: [f.staffId], reason },
    key(),
  );
  await transitionPayroll(clerk.context, duplicate.id, 'submit', { version: 1, reason }, key());
  await expect(
    reviewPayroll(
      financeOwner.context,
      duplicate.id,
      { version: 2, decision: 'Approved', reason },
      key(),
    ),
  ).rejects.toMatchObject({ code: 11000 });
  expect(
    (await db.collection<PayrollRun>('payrollRuns').findOne({ _id: duplicate.id }))?.state,
  ).toBe('Submitted');
  expect(
    await db.collection<PayEvent>('payrollLedger').countDocuments({ sourceId: duplicate.id }),
  ).toBe(0);
});
it('records approved salary Paid once and protects own payslip from other teachers and students', async () => {
  expect(await payslip(staff.context, lineId)).toContain('Unpaid');
  await expect(
    payPayroll(
      clerk.context,
      runId,
      { version: 7, date: '2026-10-01', reference: `DEMO-EARLY-${prefix}`, reason },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  const v = { version: 7, date: localDate(), reference: `DEMO-SALARY-${prefix}`, reason },
    k = key();
  const [a, b] = await Promise.all([
    payPayroll(clerk.context, runId, v, k),
    payPayroll(clerk.context, runId, v, k),
  ]);
  expect(a).toEqual(b);
  expect(await payslip(staff.context, lineId)).toContain('Paid');
  await expect(payPayroll(clerk.context, runId, v, key())).rejects.toMatchObject({ status: 409 });
  await expect(payslip(student.context, lineId)).rejects.toMatchObject({ status: 403 });
  await expect(payslip(outsider.context, lineId)).rejects.toMatchObject({ status: 403 });
  expect((await payrollView(staff.context)).lines).toHaveLength(1);
  expect((await payrollView(staff.context)).runs).toEqual([]);
});
it('retains past contract versions and exceptional approved corrections as future proposals', async () => {
  const q = await proposeContract(
    clerk.context,
    { ...contract(f.staffId, '2026-10-01', '2026-11-01', ['2026-10-19']), base: '11000000' },
    key(),
  );
  await approve(q.id);
  expect(await payslip(staff.context, lineId)).toContain('PKR 100000.00');
  const adjustment = await proposeSalaryAdjustment(
    clerk.context,
    {
      personId: f.staffId,
      periodStart: '2026-10-01',
      kind: 'Increment',
      amount: '1000',
      originalLineId: lineId,
      reason,
    },
    key(),
  );
  await approve(adjustment.id);
  const overlap = await proposeContract(clerk.context, contract(f.staffId), key());
  await expect(approve(overlap.id)).rejects.toMatchObject({ status: 409 });
  await expect(
    proposeSalaryAdjustment(
      clerk.context,
      {
        personId: f.staffId,
        periodStart: '2026-09-01',
        kind: 'Deduction',
        amount: '1',
        originalLineId: lineId,
        reason,
      },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
});
it('lists server-filtered free candidates and denies unqualified, unavailable or non-Principal replacement selection', async () => {
  const view = await replacementView(admin.context),
    o = view.affected.find((o) => o.occurrenceId === f.replacementLessonId)!;
  expect(o.candidates.some((c) => c.id === f.free)).toBe(true);
  expect(o.candidates.some((c) => c.id === f.unavailable)).toBe(false);
  expect(o.candidates.some((c) => c.id === f.unknown)).toBe(false);
  const input = {
    absenceId: f.absenceId,
    occurrenceId: f.replacementLessonId,
    teacherId: f.free,
    reason,
  };
  await expect(assignReplacement(clerk.context, input, key())).rejects.toMatchObject({
    status: 403,
  });
  await expect(
    assignReplacement(admin.context, { ...input, teacherId: f.unavailable }, key()),
  ).rejects.toMatchObject({ status: 409 });
  await expect(
    assignReplacement(admin.context, { ...input, teacherId: f.teacherId }, key()),
  ).rejects.toMatchObject({ status: 409 });
  const k = key(),
    [a, b] = await Promise.all([
      assignReplacement(admin.context, input, k),
      assignReplacement(admin.context, input, k),
    ]);
  expect(a).toEqual(b);
  replacementId = a.id;
});
it('assignment sends a real private internal notification but earns no bonus before verified delivery', async () => {
  const db = await database();
  expect(
    await db
      .collection('extraLectureVerifications')
      .countDocuments({ assignmentId: replacementId }),
  ).toBe(0);
  const notifications = await inbox(free.context),
    n = notifications.notifications.find((n) => n.href === `/payroll#replacement-${replacementId}`);
  expect(n?.title).toContain('Replacement teaching');
  await markRead(free.context, n!.id, key());
  expect(
    (await inbox(free.context)).notifications.find((x) => x.id === n!.id)?.readAt,
  ).toBeTruthy();
  await expect(
    replacementTransition(
      outsider.context,
      replacementId,
      'claim',
      { version: 1, evidence: 'Synthetic wrong teacher', reason },
      key(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  await replacementTransition(
    free.context,
    replacementId,
    'claim',
    {
      version: 1,
      evidence: 'Synthetic delivered scheduled replacement with local verification evidence',
      reason,
    },
    key(),
  );
  await expect(
    replacementTransition(admin.context, replacementId, 'verify', { version: 2, reason }, key()),
  ).rejects.toMatchObject({ code: 'INDEPENDENT_VERIFIER_REQUIRED' });
  await replacementTransition(
    reviewer.context,
    replacementId,
    'verify',
    { version: 2, reason },
    key(),
  );
  await expect(
    replacementTransition(reviewer.context, replacementId, 'verify', { version: 3, reason }, key()),
  ).rejects.toMatchObject({ status: 409 });
  expect(
    await db
      .collection('extraLectureVerifications')
      .countDocuments({ assignmentId: replacementId }),
  ).toBe(1);
});
it('includes one verified extra teaching bonus in approved payroll, never twice', async () => {
  const q = await proposeContract(
    clerk.context,
    contract(f.free, '2026-10-01', '2026-11-01', ['2026-10-19']),
    key(),
  );
  await approve(q.id);
  const r = await preparePayroll(
    clerk.context,
    { start: '2026-10-01', end: '2026-11-01', personIds: [f.free], reason },
    key(),
  );
  expect(
    (await payrollView(clerk.context)).runs.find((x) => x._id === r.id)?.lines[0],
  ).toMatchObject({ extraBonus: '50000', total: '10140000', status: 'Ready' });
  await transitionPayroll(clerk.context, r.id, 'submit', { version: 1, reason }, key());
  await reviewPayroll(
    financeOwner.context,
    r.id,
    { version: 2, decision: 'Approved', reason },
    key(),
  );
  expect(
    await (await database()).collection('payrollBonusClaims').countDocuments({ runId: r.id }),
  ).toBe(1);
  await expect(
    payPayroll(
      clerk.context,
      r.id,
      { version: 3, date: '2026-10-21', reference: `DEMO-FUTURE-${prefix}`, reason },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
});
it('requires independent expense approval and quarantined receipt scan before any commitment or cash posting', async () => {
  const e = await proposeExpense(
    clerk.context,
    {
      amount: '12345',
      category: 'Synthetic Utilities',
      vendor: 'Synthetic Vendor',
      date: '2026-10-19',
      syntheticOnly: true,
      reason,
    },
    key(),
  );
  expenseId = e.id;
  const file = await uploadExpenseFile(
    clerk.context,
    e.id,
    'receipt.txt',
    'text/plain',
    Buffer.from('Synthetic expense receipt evidence'),
    key(),
  );
  fileId = file.id;
  await expect(downloadExpenseFile(financeOwner.context, fileId)).rejects.toMatchObject({
    status: 404,
  });
  await expect(
    reviewExpense(financeOwner.context, e.id, { version: 1, decision: 'Approved', reason }, key()),
  ).rejects.toMatchObject({ status: 409 });
  await expect(
    reviewExpense(clerk.context, e.id, { version: 1, decision: 'Approved', reason }, key()),
  ).rejects.toMatchObject({ status: 403 });
  await scanExpenseFile(clerk.context, fileId, { version: 1 }, key());
  await reviewExpense(
    financeOwner.context,
    e.id,
    { version: 1, decision: 'Approved', reason },
    key(),
  );
  expect((await downloadExpenseFile(financeOwner.context, fileId)).name).toBe('receipt.txt');
  await expect(
    uploadExpenseFile(
      clerk.context,
      e.id,
      'late.txt',
      'text/plain',
      Buffer.from('Synthetic late evidence'),
      key(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  await expect(downloadExpenseFile(student.context, fileId)).rejects.toMatchObject({ status: 403 });
  await expect(expenseView(outsider.context)).rejects.toMatchObject({ status: 403 });
});
it('pays and reverses an expense through actual returned-funds approval and reconciles cash/accrual', async () => {
  await payExpense(
    clerk.context,
    expenseId,
    { version: 2, date: '2026-10-20', reference: `DEMO-EXPENSE-${prefix}`, reason },
    key(),
  );
  await expect(
    proposeExpenseReversal(
      clerk.context,
      expenseId,
      {
        version: 3,
        date: '2026-10-19',
        reference: `DEMO-PREDATE-${prefix}`,
        reasonCode: 'ReturnedFunds',
        reason,
      },
      key(),
    ),
  ).rejects.toMatchObject({
    status: 409,
    message: 'Returned funds cannot predate the original immutable expense payment.',
  });
  await expect(
    proposeExpenseReversal(
      clerk.context,
      expenseId,
      { version: 3, date: '2026-10-20', reasonCode: 'EntryError', reason },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  const before = await financialSummary(financeOwner.context, {
      from: '2026-10-19',
      to: '2026-10-20',
    }),
    q = await proposeExpenseReversal(
      clerk.context,
      expenseId,
      {
        version: 3,
        date: '2026-10-20',
        reference: `DEMO-RETURN-${prefix}`,
        reasonCode: 'ReturnedFunds',
        reason,
      },
      key(),
    );
  expect((await expenseView(clerk.context)).rows.find((x) => x._id === expenseId)?.state).toBe(
    'Paid',
  );
  await reviewExpense(
    financeOwner.context,
    q.id,
    { version: 1, decision: 'Approved', reason },
    key(),
  );
  const after = await financialSummary(financeOwner.context, {
    from: '2026-10-19',
    to: '2026-10-20',
  });
  expect(BigInt(after.cashClosing) - BigInt(before.cashClosing)).toBe(12345n);
  expect(BigInt(after.expenseAccrual) - BigInt(before.expenseAccrual)).toBe(-12345n);
  expect((await expenseView(clerk.context)).rows.find((x) => x._id === expenseId)?.state).toBe(
    'Reversed',
  );
  await expect(
    proposeExpenseReversal(
      clerk.context,
      expenseId,
      {
        version: 4,
        date: '2026-10-20',
        reasonCode: 'ReturnedFunds',
        reference: `DEMO-AGAIN-${prefix}`,
        reason,
      },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  expect(BigInt(after.cashOpening) + BigInt(after.cashChange)).toBe(BigInt(after.cashClosing));
  await expect(financialSummary(clerk.context)).rejects.toMatchObject({ status: 403 });
});
it('immutable source DB permissions protect salary, bonus claims, verifications and financial journals', async () => {
  const db = await database();
  for (const name of [
    'salaryContracts',
    'salaryAdjustments',
    'payrollPeriods',
    'payrollLines',
    'payrollBonusClaims',
    'payrollAdjustmentClaims',
    'payrollLedger',
    'extraLectureVerifications',
  ]) {
    await expect(
      db.collection(name).updateOne({ schoolId: SCHOOL }, { $set: { amount: '1' } }),
    ).rejects.toMatchObject({ code: 13 });
    await expect(db.collection(name).deleteOne({ schoolId: SCHOOL })).rejects.toMatchObject({
      code: 13,
    });
  }
  expect((await db.collection<PayrollLine>('payrollLines').findOne({ _id: lineId }))?.total).toBe(
    '10091000',
  );
});
it('Principal preparation carries no exemption from independent payroll review', async () => {
  const r = await preparePayroll(
    financeOwner.context,
    { start: '2026-09-01', end: '2026-10-01', personIds: [f.staffId], reason },
    key(),
  );
  await transitionPayroll(financeOwner.context, r.id, 'submit', { version: 1, reason }, key());
  await expect(
    reviewPayroll(financeOwner.context, r.id, { version: 2, decision: 'Approved', reason }, key()),
  ).rejects.toMatchObject({ code: 'SELF_APPROVAL_DENIED' });
  await expect(
    reviewPayroll(clerk.context, r.id, { version: 2, decision: 'Approved', reason }, key()),
  ).rejects.toMatchObject({ status: 403 });
});
it('two different reviewer submissions cannot decide one expense twice', async () => {
  const q = await proposeExpense(
    clerk.context,
    {
      amount: '100',
      category: 'Synthetic Race Expense',
      vendor: 'Synthetic Race Vendor',
      date: '2026-10-19',
      syntheticOnly: true,
      reason,
    },
    key(),
  );
  const results = await Promise.allSettled([
    reviewExpense(financeOwner.context, q.id, { version: 1, decision: 'Approved', reason }, key()),
    reviewExpense(
      secondFinanceOwner.context,
      q.id,
      { version: 1, decision: 'Rejected', reason },
      key(),
    ),
  ]);
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  expect((await expenseView(clerk.context)).rows.find((e) => e._id === q.id)?.version).toBe(2);
});
it('unpaid commitment reversal affects accrual and payable without inventing cash recovery', async () => {
  const q = await proposeExpense(
    clerk.context,
    {
      amount: '4321',
      category: 'Synthetic Unpaid Expense',
      vendor: 'Synthetic Unpaid Vendor',
      date: '2026-10-19',
      syntheticOnly: true,
      reason,
    },
    key(),
  );
  await reviewExpense(
    financeOwner.context,
    q.id,
    { version: 1, decision: 'Approved', reason },
    key(),
  );
  const before = await financialSummary(financeOwner.context);
  const reversal = await proposeExpenseReversal(
    clerk.context,
    q.id,
    { version: 2, date: '2026-10-20', reasonCode: 'CancelledCommitment', reason },
    key(),
  );
  await reviewExpense(
    financeOwner.context,
    reversal.id,
    { version: 1, decision: 'Approved', reason },
    key(),
  );
  const after = await financialSummary(financeOwner.context);
  expect(after.cashClosing).toBe(before.cashClosing);
  expect(BigInt(before.expensePayable) - BigInt(after.expensePayable)).toBe(4321n);
});
it('rejects unsafe receipt bytes and keeps the resulting expense unapproved', async () => {
  const q = await proposeExpense(
    clerk.context,
    {
      amount: '100',
      category: 'Synthetic Scan Expense',
      vendor: 'Synthetic Scan Vendor',
      date: '2026-10-19',
      syntheticOnly: true,
      reason,
    },
    key(),
  );
  const file = await uploadExpenseFile(
    clerk.context,
    q.id,
    'blocked.txt',
    'text/plain',
    Buffer.from('Synthetic MALWARE-TEST receipt'),
    key(),
  );
  await scanExpenseFile(clerk.context, file.id, { version: 1 }, key());
  await expect(downloadExpenseFile(financeOwner.context, file.id)).rejects.toMatchObject({
    status: 404,
  });
  await expect(
    reviewExpense(financeOwner.context, q.id, { version: 1, decision: 'Approved', reason }, key()),
  ).rejects.toMatchObject({ status: 409 });
  expect((await expenseView(clerk.context)).rows.find((e) => e._id === q.id)?.state).toBe(
    'Pending',
  );
});
it('prevents a second replacement bonus source when the same class period is republished with a new occurrence UUID', async () => {
  const d = await createDraft(
    admin.context,
    {
      yearId: f.yearId,
      name: 'Synthetic Republished Replacement Evidence',
      start: '2026-10-19',
      end: '2026-10-26',
      slots: f.slots,
      basedOn: f.headId,
      reason,
    },
    key(),
  );
  const head = await publishDraft(admin.context, d.id, { expectedVersion: 1, reason }, key());
  const o = await (
    await database()
  )
    .collection<Occurrence>('scheduleOccurrences')
    .findOne({ schoolId: SCHOOL, versionId: head.id, teacherId: f.teacherId });
  expect(o!._id).not.toBe(f.replacementLessonId);
  await expect(
    assignReplacement(
      admin.context,
      { absenceId: f.absenceId, occurrenceId: o!._id, teacherId: f.teacherB, reason },
      key(),
    ),
  ).rejects.toMatchObject({
    code: 'PAYROLL_CONFLICT',
    message:
      'This class period already has a replacement commitment or verified bonus source, including previous timetable versions.',
  });
});
it('preserves approved bonus history but blocks future preview after the source absence is corrected', async () => {
  const db = await database(),
    claim = await db
      .collection<{ _id: string; schoolId: string; bonusId: string; runId: string }>(
        'payrollBonusClaims',
      )
      .findOne({
        schoolId: SCHOOL,
        runId: { $exists: true },
        bonusId: {
          $in: (
            await db
              .collection<{ _id: string; teacherId: string }>('extraLectureVerifications')
              .find({ teacherId: f.free })
              .toArray()
          ).map((e) => e._id),
        },
      });
  expect(claim).toBeTruthy();
  await expect(
    db
      .collection<{ _id: string; schoolId: string; bonusId: string; runId: string }>(
        'payrollBonusClaims',
      )
      .insertOne({ ...claim!, _id: key(), runId: key() }),
  ).rejects.toMatchObject({ code: 11000 });
  const q = await requestEmployeeCorrection(
    clerk.context,
    f.absenceId,
    { expectedVersion: 2, status: 'Present', reason },
    key(),
  );
  await reviewEmployeeCorrection(
    admin.context,
    q.id,
    { expectedVersion: 1, decision: 'Approved', reason },
    key(),
  );
  const r = await preparePayroll(
    clerk.context,
    { start: '2026-10-01', end: '2026-11-01', personIds: [f.free], reason },
    key(),
  );
  expect(
    (await payrollView(clerk.context)).runs.find((x) => x._id === r.id)?.lines[0].blockers,
  ).toContain('PolicyPending: source absence changed after replacement verification.');
  expect(
    (
      await db
        .collection<PayrollLine>('payrollLines')
        .findOne({ schoolId: SCHOOL, personId: f.free })
    )?.extraBonus,
  ).toBe('50000');
});
it('rejects anonymous, forged origin, missing CSRF and invalid financial API input', async () => {
  async function api(path: string, body?: unknown, headers: Record<string, string> = {}) {
    return (body === undefined ? GET : POST)(
      new NextRequest(`https://127.0.0.2:3443/api/payroll/${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          cookie: `${cookieName()}=${clerk.token}`,
          origin: 'https://127.0.0.2:3443',
          'x-csrf-token': csrf(clerk.context),
          'content-type': 'application/json',
          'idempotency-key': key(),
          ...headers,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
      { params: Promise.resolve({ segments: path.split('/') }) },
    );
  }
  expect((await api('view', undefined, { cookie: '' })).status).toBe(401);
  expect(
    (await api('contracts', contract(f.staffId), { origin: 'https://other.test' })).status,
  ).toBe(403);
  expect(
    (
      await api(
        'runs',
        { start: '2026-09-01', end: '2026-10-01', personIds: [f.staffId], reason },
        { 'x-csrf-token': '' },
      )
    ).status,
  ).toBe(403);
  expect((await api('contracts', { ...contract(f.staffId), base: 1.1 })).status).toBe(400);
  expect((await actor(free.context)).user._id).not.toBe(clerk.id);
});
it('Principal label without named payroll, expense or replacement grants reveals no financial fields', async () => {
  const limited = await signedIdentity('Principal', { actions: ['profile.read'] });
  await expect(payrollView(limited.context)).rejects.toMatchObject({ status: 403 });
  await expect(payslip(limited.context, lineId)).rejects.toMatchObject({ status: 403 });
  await expect(financialSummary(limited.context)).rejects.toMatchObject({ status: 403 });
  await expect(expenseView(limited.context)).rejects.toMatchObject({ status: 403 });
  await expect(replacementView(limited.context)).rejects.toMatchObject({ status: 403 });
});
it('paginates retained employee choices and searches UUIDs and literal text without truncating financial history', async () => {
  const first = await payrollView(clerk.context, { employeePage: 1 }),
    second = await payrollView(clerk.context, { employeePage: 2 });
  expect(first.people.length).toBeLessThanOrEqual(50);
  expect(second.people.some((p) => first.people.some((q) => q.id === p.id))).toBe(false);
  const own = await payrollView(clerk.context, { employeeSearch: f.staffId });
  expect(own.peopleTotal).toBe(1);
  expect(own.people[0].id).toBe(f.staffId);
  const literal = await payrollView(clerk.context, { employeeSearch: '.*' });
  expect(literal.peopleTotal).toBe(0);
  const none = await payrollView(staff.context, { employeeSearch: f.teacherId });
  expect(none.people).toEqual([]);
  expect(none.lines).toHaveLength(1);
  expect(first.runs.some((r) => r._id === runId)).toBe(true);
});

it('withholds receipt bytes if the expense attachment is unlinked during storage read', async () => {
  const { privateLearningStore } = await import('@/server/learning/files'),
    { vi } = await import('vitest'),
    q = await proposeExpense(
      clerk.context,
      {
        amount: '100',
        category: 'Synthetic Race Expense',
        vendor: 'Synthetic Vendor',
        date: '2026-10-19',
        syntheticOnly: true,
        reason,
      },
      key(),
    ),
    file = await uploadExpenseFile(
      clerk.context,
      q.id,
      'raced.txt',
      'text/plain',
      Buffer.from('Synthetic receipt read race'),
      key(),
    );
  await scanExpenseFile(clerk.context, file.id, { version: 1 }, key());
  const read = privateLearningStore.read.bind(privateLearningStore);
  vi.spyOn(privateLearningStore, 'read').mockImplementationOnce(async (objectKey) => {
    const bytes = await read(objectKey);
    await scanExpenseFile(clerk.context, file.id, { version: 2 }, key(), true);
    return bytes;
  });
  try {
    await expect(downloadExpenseFile(financeOwner.context, file.id)).rejects.toMatchObject({
      status: 404,
    });
  } finally {
    vi.restoreAllMocks();
  }
});
