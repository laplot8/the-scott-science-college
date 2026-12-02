'use client';

import { useState, useId } from 'react';
import type { feeView } from '@/server/fees/service';
import { pkr, toMinor } from '@/server/finance/money';
import { Field, Save, safeForm } from './domain-forms';
import { FinanceDisclosure, financeLabel } from './finance-presentation';

type Account = Awaited<ReturnType<typeof feeView>>['accounts'][number];
type Work = {
  account: Account;
  send: (path: string, body: unknown) => Promise<unknown>;
  error: (message: string) => void;
  busy: boolean;
};

export function feeAccountState(account: Account) {
  if (!account.charges.some((charge) => !charge.voided)) return 'No active charges';
  if (BigInt(account.totals.overdue) > 0n) return 'Overdue';
  return BigInt(account.totals.outstanding) === 0n ? 'Balance settled' : 'Balance due';
}

function chargeLabel(charge: Account['charges'][number]) {
  return `Billing period ${charge.period} · due ${charge.due} · ${pkr(charge.outstanding)} remaining`;
}

export function FeePaymentForm({ account, send, error, busy }: Work) {
  const [rows, setRows] = useState([0]);
  const [split, setSplit] = useState(false);
  const [nextId, setNextId] = useState(1);
  const [manual, setManual] = useState<Record<number, boolean>>({});
  const open = account.charges.filter(
    (charge) => !charge.voided && BigInt(charge.outstanding) > 0n,
  );
  return (
    <form
      {...safeForm}
      className="finance-form"
      aria-label="Record a payment"
      onSubmit={async (e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        try {
          const amount = toMinor(String(d.get('amount')));
          const allocations = rows.map((row) => ({
            chargeId: String(d.get(manual[row] ? `chargeOverride-${row}` : `charge-${row}`)).trim(),
            amount: split ? toMinor(String(d.get(`allocation-${row}`))) : amount,
          }));
          if (new Set(allocations.map((line) => line.chargeId)).size !== allocations.length)
            throw new Error('Choose a charge only once.');
          if (allocations.reduce((sum, line) => sum + BigInt(line.amount), 0n) !== BigInt(amount))
            throw new Error('Allocation amounts must add up to the payment total.');
          await send('payments', {
            studentId: account.studentId,
            date: d.get('date'),
            reference: d.get('reference'),
            amount,
            allocations,
            reason: d.get('reason'),
          });
        } catch (err) {
          error((err as Error).message);
        }
      }}
    >
      <Field name="date" label="Payment date" type="date" required />
      <Field name="reference" label="Payment DEMO reference" required />
      <Field name="amount" label="Payment total (PKR)">
        <input name="amount" inputMode="decimal" required />
      </Field>
      <fieldset className="finance-allocations">
        <legend>{split ? 'Split payment across charges' : 'Apply payment to a charge'}</legend>
        {split && (
          <p>Enter the portion for each charge. The portions must add up to the payment total.</p>
        )}
        {rows.map((row, index) => (
          <div className="finance-allocation" key={row}>
            <Field name={`charge-${row}`} label={`Charge ${index + 1}`}>
              <select
                name={`charge-${row}`}
                defaultValue={index === 0 && open.length === 1 ? open[0].id : ''}
                required
                onChange={(e) =>
                  setManual((prev) => ({ ...prev, [row]: e.target.value === 'other' }))
                }
              >
                <option value="">Choose an open charge</option>
                {open.map((charge) => (
                  <option value={charge.id} key={charge.id}>
                    {chargeLabel(charge)}
                  </option>
                ))}
                <option value="other">Enter another charge ID</option>
              </select>
            </Field>
            {manual[row] && (
              <Field name={`chargeOverride-${row}`} label={`Charge ID ${index + 1}`} required />
            )}
            {split && (
              <Field name={`allocation-${row}`} label={`Allocated amount ${index + 1} (PKR)`}>
                <input name={`allocation-${row}`} inputMode="decimal" required />
              </Field>
            )}
            {rows.length > 1 && (
              <button
                className="secondary"
                type="button"
                onClick={() => setRows(rows.filter((r) => r !== row))}
              >
                Remove allocation {index + 1}
              </button>
            )}
          </div>
        ))}
        {split && rows.length < 50 && (
          <button
            className="secondary"
            type="button"
            onClick={() => {
              setRows([...rows, nextId]);
              setNextId(nextId + 1);
            }}
          >
            Add allocation
          </button>
        )}
        <button
          className="secondary"
          type="button"
          disabled={busy}
          aria-pressed={split}
          onClick={() => {
            if (split) setRows([rows[0]]);
            else {
              setRows([rows[0], nextId]);
              setNextId(nextId + 1);
            }
            setSplit(!split);
          }}
        >
          {split ? 'Apply to one charge' : 'Split payment'}
        </button>
      </fieldset>
      <Field name="reason" label="Payment reason" required />
      <Save busy={busy} confirm="Record payment and receipt">
        Record payment and receipt
      </Save>
    </form>
  );
}

export function FeeAdjustmentForm({ account, send, error, busy }: Work) {
  const hints = useId();
  return (
    <form
      {...safeForm}
      className="finance-form"
      aria-label="Propose a fee adjustment"
      onSubmit={async (e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        try {
          await send('adjustments', {
            studentId: account.studentId,
            kind: d.get('kind'),
            ...(d.get('chargeId') ? { chargeId: d.get('chargeId') } : {}),
            ...(d.get('originalId') ? { originalId: d.get('originalId') } : {}),
            amount: toMinor(String(d.get('amount'))),
            reason: d.get('reason'),
          });
        } catch (err) {
          error((err as Error).message);
        }
      }}
    >
      <p>
        Credits apply to a charge. A full reversal uses the original ledger event. Balances change
        after independent approval.
      </p>
      <Field name="kind" label="Adjustment type">
        <select name="kind">
          {['Concession', 'Scholarship', 'Adjustment', 'Refund', 'VoidCharge', 'ReverseCredit'].map(
            (kind) => (
              <option key={kind} value={kind}>
                {financeLabel(kind)}
              </option>
            ),
          )}
        </select>
      </Field>
      <Field name="chargeId" label="Charge for a credit">
        <input name="chargeId" list={`${hints}-charge`} />
      </Field>
      <datalist id={`${hints}-charge`}>
        {account.charges.map((charge) => (
          <option key={charge.id} value={charge.id} label={chargeLabel(charge)} />
        ))}
      </datalist>
      <Field name="originalId" label="Original event for a full reversal">
        <input name="originalId" list={`${hints}-event`} />
      </Field>
      <datalist id={`${hints}-event`}>
        {account.entries.map((entry) => (
          <option
            key={entry.id}
            value={entry.id}
            label={`${financeLabel(entry.kind)} · ${entry.date} · ${pkr(entry.amount)}`}
          />
        ))}
      </datalist>
      <Field name="amount" label="Adjustment amount (PKR)">
        <input name="amount" inputMode="decimal" required />
      </Field>
      <Field name="reason" label="Adjustment reason" required />
      <Save busy={busy}>Propose fee adjustment</Save>
      <FinanceDisclosure title="Find charge and event references">
        <ul className="finance-audit-list">
          {account.entries.map((entry) => (
            <li key={entry.id}>
              {financeLabel(entry.kind)} · {entry.date} · {entry.id}
            </li>
          ))}
        </ul>
        {!account.entries.length && <p>No ledger references in this view.</p>}
      </FinanceDisclosure>
    </form>
  );
}
