import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { database, write, change, type Store, type Tx } from '../registry/store';
import { authorize, localDate } from '../identity/policy';
import { SCHOOL, type Context } from '../identity/types';
import { AppError } from '../http';
import { transaction } from '../db';
import { exact, balanced } from '../finance/money';
import {
  expenseInput,
  expenseReverse,
  reviewInput,
  payInput,
  type Expense,
  type PayEvent,
} from './schema';
import type { Entry } from '../fees/schema';
import { dateSchema } from '../registry/schema';
import { conflict, payEvent } from './service';
export async function expenseRecord(db: Store, id: string, tx?: Tx) {
  z.uuid().parse(id);
  const e = await db
    .collection<Expense>('expenseEntries')
    .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
  if (!e) throw new AppError('NOT_FOUND', 404);
  return e;
}
export async function proposeExpense(context: Context, raw: unknown, key: string) {
  const v = expenseInput.parse(raw);
  return write(context, 'expense.prepare', key, { type: 'expense', v }, async (db, tx, who) => {
    if (v.date > localDate()) conflict('Future expense recording is blocked.');
    const row: Expense = {
      _id: randomUUID(),
      schoolId: SCHOOL,
      version: 1,
      amount: v.amount,
      category: v.category,
      vendor: v.vendor,
      date: v.date,
      authorId: who,
      state: 'Pending',
      createdAt: new Date(),
    };
    await db.collection<Expense>('expenseEntries').insertOne(row, { session: tx });
    await change(db, tx, who, row._id, v.reason, null, row);
    return { id: row._id, version: 1 };
  });
}
export async function proposeExpenseReversal(
  context: Context,
  id: string,
  raw: unknown,
  key: string,
) {
  const v = expenseReverse.parse(raw);
  return write(
    context,
    'expense.prepare',
    key,
    { type: 'expenseReversal', id, v },
    async (db, tx, who) => {
      const e = await expenseRecord(db, id, tx);
      if (!['Approved', 'Paid'].includes(e.state) || e.version !== v.version || e.reversalOf)
        conflict('Only current original Approved/Paid expense can be reversed.');
      if (v.date < e.date || v.date > localDate())
        conflict('Reversal must follow expense and not be future-dated.');
      if (e.state === 'Paid') {
        const payment = await db
          .collection<PayEvent>('payrollLedger')
          .findOne({ schoolId: SCHOOL, sourceId: id, kind: 'ExpensePaid' }, { session: tx });
        if (!payment || v.date < payment.date)
          conflict('Returned funds cannot predate the original immutable expense payment.');
      }
      if (e.state === 'Paid' && (v.reasonCode !== 'ReturnedFunds' || !v.reference))
        conflict(
          'Paid correction requires explicitly recorded returned funds and a unique reference, independently verified.',
        );
      const row: Expense = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        version: 1,
        amount: e.amount,
        category: e.category,
        vendor: e.vendor,
        date: v.date,
        authorId: who,
        state: 'Pending',
        reversalOf: id,
        originalVersion: e.version,
        reasonCode: v.reasonCode,
        ...(v.reference ? { refundReference: v.reference } : {}),
        createdAt: new Date(),
      };
      await db.collection<Expense>('expenseEntries').insertOne(row, { session: tx });
      await change(db, tx, who, row._id, v.reason, null, row);
      return { id: row._id, version: 1 };
    },
  );
}
export async function reviewExpense(context: Context, id: string, raw: unknown, key: string) {
  const v = reviewInput.parse(raw);
  return write(
    context,
    'expense.review',
    key,
    { type: 'expenseReview', id, v },
    async (db, tx, who) => {
      const e = await expenseRecord(db, id, tx);
      if (e.authorId === who) throw new AppError('SELF_APPROVAL_DENIED', 403);
      if (e.state !== 'Pending' || e.version !== v.version)
        conflict('Expense changed or already reviewed.');
      if (v.decision === 'Approved') {
        const unsafeReceipt = await db
          .collection<{
            schoolId: string;
            expenseId: string;
            attached: boolean;
            state: string;
            scan: string;
          }>('expenseFiles')
          .findOne(
            {
              schoolId: SCHOOL,
              expenseId: id,
              attached: true,
              $or: [{ state: { $ne: 'Clean' } }, { scan: { $ne: 'Passed' } }],
            },
            { session: tx },
          );
        if (unsafeReceipt)
          conflict('Scan or unlink every quarantined/rejected receipt before approving.');
        if (e.reversalOf) {
          const original = await expenseRecord(db, e.reversalOf, tx);
          if (
            !['Approved', 'Paid'].includes(original.state) ||
            original.version !== e.originalVersion
          )
            conflict('Original expense changed; propose a new exact reversal.');
          await payEvent(db, tx, {
            kind: 'ExpenseReversed',
            sourceId: id,
            originalId: original._id,
            amount: e.amount,
            date: e.date,
            actorId: who,
            ...(e.refundReference ? { reference: e.refundReference } : {}),
            legs: [
              {
                account: original.state === 'Paid' ? 'Cash:LocalDemo' : 'ExpensePayable',
                delta: e.amount,
              },
              { account: 'OperationalExpense', delta: exact(-BigInt(e.amount)) },
            ],
          });
          const afterOriginal = {
            ...original,
            state: 'Reversed' as const,
            version: original.version + 1,
          };
          await db
            .collection<Expense>('expenseEntries')
            .replaceOne({ _id: original._id, version: original.version }, afterOriginal, {
              session: tx,
            });
          await change(db, tx, who, original._id, v.reason, original, afterOriginal);
        } else
          await payEvent(db, tx, {
            kind: 'ExpenseApproved',
            sourceId: id,
            amount: e.amount,
            date: e.date,
            actorId: who,
            legs: [
              { account: 'OperationalExpense', delta: e.amount },
              { account: 'ExpensePayable', delta: exact(-BigInt(e.amount)) },
            ],
          });
      }
      const after = {
        ...e,
        state: v.decision,
        version: e.version + 1,
        approverId: who,
        decisionReason: v.reason,
      };
      await db
        .collection<Expense>('expenseEntries')
        .replaceOne({ _id: id, version: e.version }, after, { session: tx });
      await change(db, tx, who, id, v.reason, e, after);
      return { id, version: after.version };
    },
  );
}
export async function payExpense(context: Context, id: string, raw: unknown, key: string) {
  const v = payInput.parse(raw);
  return write(
    context,
    'expense.prepare',
    key,
    { type: 'expensePaid', id, v },
    async (db, tx, who) => {
      const e = await expenseRecord(db, id, tx);
      if (e.state !== 'Approved' || e.version !== v.version || e.reversalOf)
        conflict('Only an independently approved original expense may be recorded Paid.');
      if (v.date < e.date || v.date > localDate())
        conflict('Use an expense payment date on/after expense and not in the future.');
      const approved = await db
        .collection<PayEvent>('payrollLedger')
        .findOne({ schoolId: SCHOOL, sourceId: id, kind: 'ExpenseApproved' }, { session: tx });
      if (!approved || approved.amount !== e.amount)
        conflict('Approved immutable expense liability does not match its projection.');
      await payEvent(db, tx, {
        kind: 'ExpensePaid',
        sourceId: id,
        amount: e.amount,
        date: v.date,
        actorId: who,
        reference: v.reference,
        legs: [
          { account: 'ExpensePayable', delta: e.amount },
          { account: 'Cash:LocalDemo', delta: exact(-BigInt(e.amount)) },
        ],
      });
      const after = { ...e, state: 'Paid' as const, version: e.version + 1 };
      await db
        .collection<Expense>('expenseEntries')
        .replaceOne({ _id: id, version: e.version }, after, { session: tx });
      await change(db, tx, who, id, v.reason, e, after);
      return { id, version: after.version };
    },
  );
}
export async function expenseView(context: Context) {
  await authorize(context, 'expense.read', { _id: SCHOOL, schoolId: SCHOOL });
  const db = await database(),
    rows = await db
      .collection<Expense>('expenseEntries')
      .find({ schoolId: SCHOOL })
      .sort({ createdAt: -1 })
      .limit(501)
      .toArray();
  if (rows.length > 500) conflict('Expense history requires pagination.');
  await authorize(context, 'expense.read', { _id: SCHOOL, schoolId: SCHOOL }, { db });
  return { rows };
}
export async function financialSummary(context: Context, raw: unknown = {}) {
  const v = z
    .object({
      from: dateSchema.optional(),
      to: dateSchema.optional(),
    })
    .strict()
    .refine((v) => !v.from || !v.to || v.from <= v.to)
    .parse(raw);
  await authorize(context, 'finance.summary', { _id: SCHOOL, schoolId: SCHOOL });
  const summary = await transaction(async (db, tx) => {
    await authorize(context, 'finance.summary', { _id: SCHOOL, schoolId: SCHOOL }, { db, tx });
    // Full source first: opening position and closing position are not mixed with window flows.
    const fee = await db
        .collection<Entry>('feeEntries')
        .find({ schoolId: SCHOOL }, { session: tx })
        .limit(10001)
        .toArray(),
      pay = await db
        .collection<PayEvent>('payrollLedger')
        .find({ schoolId: SCHOOL }, { session: tx })
        .limit(10001)
        .toArray();
    if (fee.length > 10000 || pay.length > 10000)
      conflict('Financial reconciliation requires scoped pagination at this scale.');
    const all = [...fee, ...pay];
    all.forEach((e) => balanced(e.legs));
    const before = (date: string) => !!v.from && date < v.from,
      inWindow = (date: string) => (!v.from || date >= v.from) && (!v.to || date <= v.to),
      through = (date: string) => !v.to || date <= v.to;
    const control = (account: string, predicate: (d: string) => boolean) =>
      exact(
        all
          .filter((e) => predicate(e.date))
          .flatMap((e) => e.legs)
          .filter((l) => l.account === account)
          .reduce((s, l) => s + BigInt(l.delta), 0n),
      );
    const flow = (kind: string) =>
      exact(
        all
          .filter((e) => e.kind === kind && inWindow(e.date))
          .reduce((s, e) => s + BigInt(e.amount), 0n),
      );
    const cashOpening = control('Cash:LocalDemo', before),
      cashChange = control('Cash:LocalDemo', inWindow),
      cashClosing = control('Cash:LocalDemo', through);
    if (BigInt(cashOpening) + BigInt(cashChange) !== BigInt(cashClosing))
      conflict('Cash opening plus movement does not reconcile.');
    const receivable = exact(
      all
        .filter((e) => through(e.date))
        .flatMap((e) => e.legs)
        .filter((l) => l.account.startsWith('Receivable:'))
        .reduce((s, l) => s + BigInt(l.delta), 0n),
    );
    return {
      basis:
        'Operational synthetic ledger, not certified accounting. Cash flow uses transaction dates; closing receivables/payables include all dated sources through the end. No opening bank/cash balance was imported.',
      cashOpening,
      cashChange,
      cashClosing,
      feesCollected: flow('Payment'),
      feesRefunded: flow('Refund'),
      salaryPaid: flow('PayrollPaid'),
      expensePaid: flow('ExpensePaid'),
      expenseRecovered: exact(
        pay
          .filter((e) => e.kind === 'ExpenseReversed' && inWindow(e.date))
          .flatMap((e) => e.legs)
          .filter((l) => l.account === 'Cash:LocalDemo')
          .reduce((s, l) => s + BigInt(l.delta), 0n),
      ),
      receivable,
      payrollPayable: exact(-BigInt(control('PayrollPayable', through))),
      expensePayable: exact(-BigInt(control('ExpensePayable', through))),
      payrollAccrual: control('PayrollExpense', inWindow),
      expenseAccrual: control('OperationalExpense', inWindow),
    };
  });
  await authorize(context, 'finance.summary', { _id: SCHOOL, schoolId: SCHOOL });
  return summary;
}
