import type { financialSummary } from '@/server/payroll/expenses';
import type { payrollView } from '@/server/payroll/service';
import type { ContractInput } from '@/server/payroll/schema';
import { FinanceDisclosure, FinanceMoney, financeLabel } from './finance-presentation';

type View = Awaited<ReturnType<typeof payrollView>>;
type Summary = Awaited<ReturnType<typeof financialSummary>>;

export function ContractAmounts({ terms }: { terms: Omit<ContractInput, 'reason'> }) {
  return (
    <>
      <FinanceMoney
        entries={[
          ['Monthly base', terms.base],
          ['Allowances', terms.allowances],
          ['Fixed deduction', terms.fixedDeduction],
          ...(terms.absentDayDeduction === undefined
            ? []
            : [['Deduction per verified absence', terms.absentDayDeduction] as const]),
          ...(terms.extraLectureRate === undefined
            ? []
            : [['Verified extra-lecture rate', terms.extraLectureRate] as const]),
        ]}
      />
      <p>Attendance basis · {financeLabel(terms.attendanceRule)}</p>
    </>
  );
}

export function SalaryProposal({
  proposal,
  employee,
}: {
  proposal: View['proposals'][number];
  employee?: string;
}) {
  const terms = proposal.payload;
  return (
    <>
      {employee && <p>{employee}</p>}
      {'base' in terms ? (
        <>
          <p>
            Effective {terms.start} through {terms.end} (end exclusive)
          </p>
          <ContractAmounts terms={terms} />
        </>
      ) : (
        <>
          <p>Payroll month starting {terms.periodStart}</p>
          <FinanceMoney entries={[[terms.kind, terms.amount]]} />
        </>
      )}
      <FinanceDisclosure title="Proposal and audit details">
        <dl className="finance-audit">
          <div>
            <dt>Proposal ID</dt>
            <dd>{proposal._id}</dd>
          </div>
          <div>
            <dt>Version</dt>
            <dd>{proposal.version}</dd>
          </div>
          <div>
            <dt>Employee record ID</dt>
            <dd>{terms.personId}</dd>
          </div>
          <div>
            <dt>Proposer ID</dt>
            <dd>{proposal.proposerId}</dd>
          </div>
          {proposal.reviewerId && (
            <div>
              <dt>Reviewer ID</dt>
              <dd>{proposal.reviewerId}</dd>
            </div>
          )}
          {proposal.resultId && (
            <div>
              <dt>Result ID</dt>
              <dd>{proposal.resultId}</dd>
            </div>
          )}
          {'workDates' in terms && (
            <div>
              <dt>Declared work dates</dt>
              <dd>{terms.workDates.join(', ')}</dd>
            </div>
          )}
          {'originalLineId' in terms && terms.originalLineId && (
            <div>
              <dt>Original approved line ID</dt>
              <dd>{terms.originalLineId}</dd>
            </div>
          )}
          <div>
            <dt>Proposal reason</dt>
            <dd>{terms.reason}</dd>
          </div>
          {proposal.decisionReason && (
            <div>
              <dt>Decision reason</dt>
              <dd>{proposal.decisionReason}</dd>
            </div>
          )}
        </dl>
      </FinanceDisclosure>
    </>
  );
}

export function KhataBalances({ summary: d }: { summary: Summary }) {
  return (
    <div className="finance-list">
      <section className="finance-record">
        <h3>Cash balances</h3>
        <p>
          Opening before the selected start, movement in the selected period, and closing through
          its end.
        </p>
        <FinanceMoney
          label="Cash balances"
          entries={[
            ['Opening cash', d.cashOpening],
            ['Net cash movement', d.cashChange],
            ['Closing cash', d.cashClosing],
          ]}
        />
      </section>
      <section className="finance-record">
        <h3>Cash activity</h3>
        <p>Recorded cash events by transaction date.</p>
        <FinanceMoney
          label="Cash activity"
          entries={[
            ['Fees collected', d.feesCollected],
            ['Fees refunded', d.feesRefunded],
            ['Salary paid', d.salaryPaid],
            ['Expenses paid', d.expensePaid],
            ['Expense funds recovered', d.expenseRecovered],
          ]}
        />
      </section>
      <section className="finance-record">
        <h3>Accrued expenses</h3>
        <p>Payroll and operating expenses recognized in the selected period.</p>
        <FinanceMoney
          label="Accrued expenses"
          entries={[
            ['Payroll expense', d.payrollAccrual],
            ['Operating expense', d.expenseAccrual],
          ]}
        />
      </section>
      <section className="finance-record">
        <h3>Closing receivables and payables</h3>
        <p>All dated sources through the selected end.</p>
        <FinanceMoney
          label="Closing receivables and payables"
          entries={[
            ['Fees receivable', d.receivable],
            ['Payroll payable', d.payrollPayable],
            ['Expense payable', d.expensePayable],
          ]}
        />
      </section>
      <FinanceDisclosure title="Reconciliation basis">
        <p>{d.basis}</p>
      </FinanceDisclosure>
    </div>
  );
}
