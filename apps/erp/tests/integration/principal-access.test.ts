import { afterAll, beforeAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { NextRequest } from 'next/server';
import { GET as dashboard } from '@/app/api/dashboard/route';
import { GET as administration } from '@/app/api/dashboard/administration/route';
import { GET as fees, POST as writeFees } from '@/app/api/fees/[...segments]/route';
import {
  GET as identity,
  PATCH as changeIdentity,
  POST as createIdentity,
} from '@/app/api/identity/[...segments]/route';
import { GET as payroll } from '@/app/api/payroll/[...segments]/route';
import { GET as registry } from '@/app/api/registry/[...segments]/route';
import { GET as reports, POST as writeReports } from '@/app/api/reports/[[...segments]]/route';
import { GET as assistant, POST as ask } from '@/app/api/assistant/route';
import { GET as actions, POST as act } from '@/app/api/assistant/actions/route';
import { readPrincipalPresentation } from '@/app/dashboard/principal-presentation';
import { config } from '@/server/config';
import { connection, database } from '@/server/db';
import { csrf, login } from '@/server/identity/auth';
import { runReadTool } from '@/server/ai/tools';
import { cookieName } from '@/server/identity/cookies';
import { SCHOOL, type Session } from '@/server/identity/types';
import {
  chargeStudent,
  payStudent,
  proposeAdjustment,
  proposePlan,
  reviewFee,
} from '@/server/fees/service';
import { proposeExpense } from '@/server/payroll/expenses';
import { scanExpenseFile, uploadExpenseFile } from '@/server/payroll/files';
import { pkr } from '@/server/finance/money';
import type { PayEvent, PayrollLine } from '@/server/payroll/schema';
import { requestReport } from '@/server/reports/service';
import { storeArtifact } from '@/server/reports/files';
import type { ReportArtifact, ReportJob } from '@/server/reports/schema';
import type { RegistryRecord } from '@/server/registry/schema';
import { academicFixture } from '../registry-fixtures';
import {
  beginIdentityFixtureBatch,
  guardTestDatabase,
  makeIdentity,
  protectedFile,
  signedIdentity,
} from '../fixtures';
import {
  bindTestFinanceOwner,
  revokeTestFinanceOwner,
  signedFinanceOwner,
} from '../finance-owner-fixture';

let period = '2026-04-03';
const reason = 'Synthetic Principal access regression';
const amount = '9876543';
const salary = '8765432';
const expense = '7654321';
const fileMarker = 'Synthetic protected expense evidence with exact monetary value ' + expense;
let dateQuery = '?from=' + period + '&to=' + period;
type Signed = Pick<Awaited<ReturnType<typeof login>>, 'token' | 'context'>;
let principal: Signed,
  limited: Signed,
  mixed: Signed,
  clerk: Signed,
  student: Signed,
  outsider: Signed,
  owner: Signed,
  staff: Signed;
let ownerId: string,
  f: Awaited<ReturnType<typeof academicFixture>>,
  chargeId: string,
  planId: string;
let paidReceipt: string, payrollLine: string, runId: string, expenseId: string, expenseFile: string;

function request(
  path: string,
  user?: Signed,
  body?: unknown,
  headers: Record<string, string> = {},
  method: 'POST' | 'PATCH' = 'POST',
) {
  const origin = config().ERP_APP_ORIGIN;
  return new NextRequest(origin + path, {
    headers: {
      ...(user ? { cookie: cookieName() + '=' + user.token } : {}),
      ...(body
        ? {
            origin,
            'content-type': 'application/json',
            'x-csrf-token': csrf(user!.context),
            'idempotency-key': randomUUID(),
          }
        : {}),
      ...headers,
    },
    ...(body ? { method, body: JSON.stringify(body) } : {}),
  });
}
const segments = (...segments: string[]) => ({ params: Promise.resolve({ segments }) });
const getStatus = (user: Signed | undefined, studentId: string, date = period) =>
  fees(
    request('/api/fees/status?studentId=' + studentId + '&period=' + date, user),
    segments('status'),
  );

async function expectStatus(state: string, date = period) {
  const r = await getStatus(principal, f.studentA, date);
  expect(r.status).toBe(200);
  expect(r.headers.get('cache-control')).toContain('no-store');
  expect((await r.json()).data).toStrictEqual({
    studentId: f.studentA,
    period: date,
    status: state,
  });
}

async function denied(response: Response, status = 403) {
  expect(response.status).toBe(status);
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(response.headers.get('content-disposition')).toBeNull();
  const payload = await response.text();
  expect(payload).not.toContain(amount);
  expect(payload).not.toContain(salary);
  expect(payload).not.toContain(expense);
  expect(payload).not.toContain(fileMarker);
  expect(JSON.parse(payload)).not.toHaveProperty('data');
}

async function pay(value: string) {
  return payStudent(
    clerk.context,
    {
      studentId: f.studentA,
      date: period,
      reference: 'DEMO-' + randomUUID().slice(0, 16),
      amount: value,
      allocations: [{ chargeId, amount: value }],
      reason,
    },
    randomUUID(),
  );
}
const approval = { version: 1, decision: 'Approved', reason };

beforeAll(async () => {
  await guardTestDatabase();
  await beginIdentityFixtureBatch();
  const db = await database();
  const existing = new Set(await db.collection('payrollLedger').distinct('date'));
  for (let month = 4; month <= 12; month++) {
    for (let day = 1; day <= 28; day++) {
      const candidate = `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (!existing.has(candidate)) {
        period = candidate;
        dateQuery = '?from=' + period + '&to=' + period;
        break;
      }
    }
    if (!existing.has(period)) break;
  }
  principal = await signedIdentity('Principal');
  limited = await signedIdentity('Principal', { actions: ['profile.read'] });
  const mixedAccount = await signedIdentity('Principal', {
    roles: ['Clerk', 'Student', 'Principal'],
  });
  mixed = mixedAccount;
  await bindTestFinanceOwner(mixedAccount.id, ['finance.summary', 'finance.approve']);
  clerk = await signedIdentity('Clerk');
  const financeOwner = await signedFinanceOwner(['finance.summary', 'finance.approve']);
  owner = financeOwner;
  ownerId = financeOwner.id;
  const studentAccount = await makeIdentity('Student');
  student = await login(studentAccount.email, studentAccount.password, randomUUID());
  outsider = await signedIdentity('Student');
  const employee = await signedIdentity('Staff');
  staff = employee;
  f = await academicFixture(principal.context, {
    a: studentAccount.id,
    b: (await makeIdentity('Student')).id,
    teacher: (await makeIdentity('Teacher')).id,
  });
  const plan = await proposePlan(
    clerk.context,
    {
      code: 'DEMO-PRIV-' + randomUUID().slice(0, 8),
      name: 'Synthetic payment status plan',
      start: '2026-01-01',
      end: '2027-01-01',
      components: [{ label: 'Synthetic Tuition', amount }],
      syntheticOnly: true,
      paymentsAuthorized: true,
      reason,
    },
    randomUUID(),
  );
  planId = (await reviewFee(owner.context, plan.id, approval, randomUUID())).resultId!;
  chargeId = (
    await chargeStudent(
      clerk.context,
      {
        studentId: f.studentA,
        planId,
        date: period,
        due: period,
        period,
        reason,
      },
      randomUUID(),
    )
  ).id;
  payrollLine = randomUUID();
  runId = randomUUID();
  await db.collection<PayrollLine>('payrollLines').insertOne({
    _id: payrollLine,
    schoolId: SCHOOL,
    runId,
    periodId: randomUUID(),
    personId: randomUUID(),
    ownerId: employee.id,
    name: 'Synthetic payroll recipient',
    start: period,
    end: '2026-05-01',
    status: 'Ready',
    blockers: [],
    contractId: randomUUID(),
    contractVersion: 1,
    base: salary,
    allowances: '0',
    deductions: '0',
    extraBonus: '0',
    adjustments: '0',
    total: salary,
    attendance: [],
    workDates: [period],
    extraIds: [],
    adjustmentIds: [],
    sourceHash: randomUUID(),
    approvedBy: employee.id,
    approvedAt: new Date(),
  });
  await db.collection<PayEvent>('payrollLedger').insertOne({
    _id: randomUUID(),
    schoolId: SCHOOL,
    kind: 'PayrollPaid',
    sourceId: runId,
    amount: salary,
    date: period,
    actorId: employee.id,
    createdAt: new Date(),
    legs: [
      { account: 'Cash:LocalDemo', delta: '-' + salary },
      { account: 'PayrollPayable', delta: salary },
    ],
  });
  expenseId = (
    await proposeExpense(
      clerk.context,
      {
        category: 'Synthetic expense evidence',
        vendor: 'Synthetic vendor',
        amount: expense,
        date: period,
        reason,
        syntheticOnly: true,
      },
      randomUUID(),
    )
  ).id;
  expenseFile = (
    await uploadExpenseFile(
      clerk.context,
      expenseId,
      'receipt.txt',
      'text/plain',
      Buffer.from(fileMarker),
      randomUUID(),
    )
  ).id;
  await scanExpenseFile(clerk.context, expenseFile, { version: 1 }, randomUUID());
});

afterAll(async () => {
  await (await connection()).close();
});

it('returns only dated payment statuses and treats refunds, credits and voids accurately', async () => {
  await expectStatus('Unpaid');
  const partial = await pay('1234567');
  await expectStatus('Partial');
  const rest = await pay('8641976');
  paidReceipt = partial.receiptId;
  await expectStatus('Paid');

  const refund = await proposeAdjustment(
    clerk.context,
    {
      studentId: f.studentA,
      originalId: rest.id,
      kind: 'Refund',
      amount: '8641976',
      reason,
    },
    randomUUID(),
  );
  await reviewFee(owner.context, refund.id, approval, randomUUID());
  await expectStatus('Partial');

  const credit = await proposeAdjustment(
    clerk.context,
    {
      studentId: f.studentA,
      chargeId,
      kind: 'Concession',
      amount: '8641976',
      reason,
    },
    randomUUID(),
  );
  await reviewFee(owner.context, credit.id, approval, randomUUID());
  await expectStatus('SettledByCredit');

  const emptyPeriod = '2026-05-01';
  await expectStatus('NoCharge', emptyPeriod);
  const disposableCharge = await chargeStudent(
    clerk.context,
    {
      studentId: f.studentA,
      planId,
      date: emptyPeriod,
      due: emptyPeriod,
      period: emptyPeriod,
      reason,
    },
    randomUUID(),
  );
  const voidCharge = await proposeAdjustment(
    clerk.context,
    {
      studentId: f.studentA,
      originalId: disposableCharge.id,
      kind: 'VoidCharge',
      amount,
      reason,
    },
    randomUUID(),
  );
  await reviewFee(owner.context, voidCharge.id, approval, randomUUID());
  await expectStatus('NoCharge', emptyPeriod);

  await denied(await getStatus(undefined, f.studentA), 401);
  await denied(await getStatus(limited, f.studentA));
  await denied(await getStatus(clerk, f.studentA));
  await denied(await getStatus(student, f.studentA));
  await denied(await getStatus(principal, randomUUID()), 404);
  await denied(await getStatus(principal, f.studentA, '2025-04-01'), 404);
  const db = await database();
  const anotherSchool = randomUUID();
  await db
    .collection<{
      _id: string;
      schoolId: string;
      active: boolean;
      data: { kind: string; code?: string };
    }>('registryRecords')
    .insertOne({
      _id: anotherSchool,
      schoolId: 'synthetic-other-school',
      active: true,
      data: { kind: 'Student', code: `STUDENT-${anotherSchool}` },
    });
  await denied(await getStatus(principal, anotherSchool), 404);
  await denied(
    await fees(
      request(
        '/api/fees/status?studentId=' + f.studentA + '&period=' + period + '&amount=true',
        principal,
      ),
      segments('status'),
    ),
    400,
  );
});

it('enforces Principal privacy on populated ledgers, receipts, payroll and expense bytes across roles', async () => {
  expect(paidReceipt).toBeDefined();
  const ownReceipt = (user: Signed, id = paidReceipt) =>
    fees(request('/api/fees/' + id + '/receipt', user), segments(id, 'receipt'));
  const payrollFile = (user: Signed, id = expenseFile) =>
    payroll(request('/api/payroll/files/' + id, user), segments('files', id));
  for (const user of [principal, mixed]) {
    await denied(
      await fees(request('/api/fees/view?studentId=' + f.studentA, user), segments('view')),
    );
    await denied(await ownReceipt(user));
    await denied(await ownReceipt(user, randomUUID()));
    for (const path of [
      ['summary'],
      ['view'],
      ['expenses'],
      ['payslips', payrollLine],
      ['expenses', expenseId, 'files'],
    ])
      await denied(
        await payroll(request('/api/payroll/' + path.join('/'), user), segments(...path)),
      );
    await denied(await payrollFile(user));
    await denied(await payrollFile(user, randomUUID()));
    await denied(
      await writeFees(
        request('/api/fees/' + randomUUID() + '/review', user, approval),
        segments(randomUUID(), 'review'),
      ),
    );
  }
  const office = await fees(
    request('/api/fees/view?studentId=' + f.studentA, clerk),
    segments('view'),
  );
  expect(office.status).toBe(200);
  expect(
    (await office.json()).data.accounts[0].charges.some(
      (c: { amount: string }) => c.amount === amount,
    ),
  ).toBe(true);
  for (const user of [student, clerk])
    expect(await (await ownReceipt(user)).text()).toContain(pkr('1234567'));
  await denied(await ownReceipt(outsider));
  const ownPay = await payroll(
    request('/api/payroll/payslips/' + payrollLine, staff),
    segments('payslips', payrollLine),
  );
  expect(ownPay.status).toBe(200);
  expect(await ownPay.text()).toContain(pkr(salary));
  expect(await (await payrollFile(clerk)).text()).toBe(fileMarker);

  const summary = (user: Signed) =>
    payroll(request('/api/payroll/summary' + dateQuery, user), segments('summary'));
  await denied(await summary(clerk));
  const approved = await summary(owner);
  expect(approved.status).toBe(200);
  expect((await approved.json()).data).toMatchObject({ salaryPaid: salary });
  const sessions = (await database()).collection<Session>('sessions');
  const ownerSession = { _id: owner.context.tokenHash };
  const freshAt = (await sessions.findOne(ownerSession))!.createdAt;
  await sessions.updateOne(ownerSession, {
    $set: { createdAt: new Date(Date.now() - 6 * 60 * 1000) },
  });
  const stale = await summary(owner);
  expect(stale.status).toBe(403);
  expect((await stale.json()).error.code).toBe('FORBIDDEN');
  await sessions.updateOne(ownerSession, { $set: { createdAt: freshAt } });
  await expect(
    (await database())
      .collection<{ _id: string }>('financeOwnerAssignments')
      .deleteOne({ _id: ownerId }),
  ).rejects.toMatchObject({ code: 13 });
});

it('limits fee student search to authorized active enrollment and a minimal roster response', async () => {
  const db = await database();
  const record = await db
    .collection<RegistryRecord>('registryRecords')
    .findOne({ _id: f.studentA });
  if (!record || record.data.kind !== 'Student') throw Error('STUDENT_FIXTURE_MISSING');
  const { code, name } = record.data;
  const find = (user?: Signed, q = code, date = period) => {
    const params = new URLSearchParams({ q, period: date });
    return fees(
      request(`/api/fees/status/students?${params}`, user),
      segments('status', 'students'),
    );
  };
  const allowed = await find(principal);
  expect(allowed.status).toBe(200);
  expect(allowed.headers.get('cache-control')).toContain('no-store');
  expect((await allowed.json()).data).toStrictEqual({
    period,
    rows: [{ studentId: f.studentA, name, code }],
    more: false,
  });
  for (const [term, date] of [
    ['.*', period],
    [code, '2025-04-01'],
  ]) {
    const empty = await find(principal, term, date);
    expect(empty.status).toBe(200);
    expect((await empty.json()).data).toStrictEqual({ period: date, rows: [], more: false });
  }
  const statusOnly = await signedIdentity('Principal', { actions: ['fees.read'] });
  expect((await getStatus(statusOnly, f.studentA)).status).toBe(200);
  for (const user of [limited, statusOnly, clerk, student]) await denied(await find(user));
  await denied(await find(), 401);
  await denied(await find(principal, 'a'), 400);
});

it('keeps financial audit snapshots and opaque legacy files out of Principal responses', async () => {
  const db = await database();
  expect(
    await db.collection('registryRevisions').findOne({ schoolId: SCHOOL, resourceId: expenseId }),
  ).toMatchObject({ after: { amount: expense } });
  const revisions = (user: Signed, id: string) =>
    registry(request('/api/registry/revisions/' + id, user), segments('revisions', id));
  const otherModule = await revisions(principal, expenseId);
  expect(otherModule.status).toBe(200);
  expect((await otherModule.json()).data).toStrictEqual([]);
  for (const user of [principal, clerk]) {
    const studentHistory = await revisions(user, f.studentA);
    expect(studentHistory.status).toBe(200);
    expect((await studentHistory.json()).data[0]).toMatchObject({
      after: { _id: f.studentA, data: { kind: 'Student' } },
    });
  }

  const legacy = await protectedFile(randomUUID(), { kind: 'report' });
  await writeFile(resolve(config().ERP_FILE_ROOT, legacy.objectKey!), fileMarker);
  for (const user of [principal, mixed])
    await denied(
      await identity(
        request('/api/identity/files/' + legacy._id, user),
        segments('files', legacy._id),
      ),
      404,
    );
});

it('requires independent assignment when granting wide Clerk finance access', async () => {
  const fullClerk = {
    email: `delegation-${randomUUID()}@synthetic.test`,
    displayName: 'Synthetic delegation check',
    password: randomUUID(),
    roles: [{ role: 'Clerk' }],
  };
  const accounts = '/api/identity/accounts';
  const deniedCreation = await createIdentity(
    request(accounts, principal, fullClerk),
    segments('accounts'),
  );
  expect(deniedCreation.status).toBe(403);
  expect((await deniedCreation.json()).error.code).toBe('INDEPENDENT_FINANCE_GRANT_REQUIRED');
  const limitedClerk = await createIdentity(
    request(accounts, principal, {
      ...fullClerk,
      roles: [{ role: 'Clerk', actions: ['registry.manage'] }],
    }),
    segments('accounts'),
  );
  expect(limitedClerk.status).toBe(201);
  const { id } = (await limitedClerk.json()).data;
  const deniedPromotion = await changeIdentity(
    request(
      accounts + '/' + id,
      principal,
      { expectedVersion: 1, roles: fullClerk.roles },
      {},
      'PATCH',
    ),
    segments('accounts', id),
  );
  expect(deniedPromotion.status).toBe(403);
  expect((await deniedPromotion.json()).error.code).toBe('INDEPENDENT_FINANCE_GRANT_REQUIRED');
});

it('keeps dashboard academic and applies privileged guards on the separate route', async () => {
  const db = await database();
  const fresh = await administration(
    request('/api/dashboard/administration' + dateQuery, principal),
  );
  expect(fresh.status).toBe(200);
  expect((await fresh.json()).data).toMatchObject({
    deniedAuthorizationEvents: expect.any(Number),
    failedInternalNotifications: expect.any(Number),
  });
  const raw = await dashboard(request('/api/dashboard' + dateQuery, principal));
  expect(raw.status).toBe(200);
  const data = (await raw.json()).data;
  expect(data.role).toBe('Principal');
  expect(data.activeStudentCount).toBeGreaterThanOrEqual(2);
  expect(JSON.stringify(data)).not.toMatch(
    /Finance ·|\bPKR\b|Pending fee approvals|Denied authorization events|Failed internal notifications|\/payroll|\/fees/,
  );
  const view = await readPrincipalPresentation(
    principal.context,
    { queue: 'approvals', from: period, to: period },
    [],
  );
  expect(view.journeys).toContain('/registry');
  expect(view.activeStudents).toBe(data.activeStudentCount);
  expect(JSON.stringify(view)).not.toContain(amount);
  await denied(await administration(request('/api/dashboard/administration' + dateQuery, student)));
  const analytics = await reports(
    request('/api/reports/analytics' + dateQuery, principal),
    segments('analytics'),
  );
  expect(analytics.status).toBe(200);
  const academic = (await analytics.json()).data;
  expect(academic).not.toHaveProperty('finance');
  expect(academic.basis).not.toHaveProperty('finance');
  for (const role of ['Clerk', 'Student']) {
    const switched = await dashboard(
      request('/api/dashboard' + dateQuery + '&role=' + role, mixed),
    );
    expect(switched.status).toBe(200);
    expect(JSON.stringify((await switched.json()).data)).not.toMatch(/\bPKR\b|\/fees|\/payroll/);
  }
  await expectStatus('SettledByCredit');
  await db
    .collection<Session>('sessions')
    .updateOne(
      { _id: limited.context.tokenHash },
      { $set: { idleExpiresAt: new Date(Date.now() - 1) } },
    );
  await denied(await dashboard(request('/api/dashboard', limited)), 401);
});

it('denies financial report jobs and reused tokens while retaining valid academic download access', async () => {
  const fresh = await signedIdentity('Principal');
  const q = {
    kind: 'StudentPTM',
    studentId: f.studentA,
    sectionId: f.sectionA,
    from: period,
    to: period,
  };
  const { id } = await requestReport(fresh.context, q, randomUUID());
  const db = await database();
  const job = (await db.collection<ReportJob>('reportJobs').findOne({ _id: id }))!;
  const reportId = randomUUID();
  const objectKey = id + '/' + reportId + '.pdf';
  const goodContent = 'Synthetic academic report fixture';
  const bytes = await storeArtifact(objectKey, Buffer.from(goodContent));
  const good: ReportArtifact = {
    _id: reportId,
    schoolId: SCHOOL,
    jobId: id,
    attempt: 1,
    kind: 'StudentPDF',
    studentId: f.studentA,
    objectKey,
    ...bytes,
    createdAt: new Date(),
    expiresAt: job.expiresAt,
  };
  await db.collection<ReportArtifact>('reportArtifacts').insertOne(good);
  await db
    .collection<ReportJob>('reportJobs')
    .updateOne({ _id: id }, { $set: { state: 'Completed', artifactIds: [reportId] } });
  const mint = (artifactId: string, user = fresh) =>
    writeReports(
      request('/api/reports/download-grant', user, { artifactId }),
      segments('download-grant'),
    );
  const download = (artifactId: string, token: string, user: Signed = fresh) =>
    reports(
      request('/api/reports/download/' + artifactId, user, undefined, {
        'x-report-download': token,
      }),
      segments('download', artifactId),
    );
  const tokenResponse = await mint(reportId);
  expect(tokenResponse.status).toBe(200);
  const token = (await tokenResponse.json()).data.token;
  await denied(await download(reportId, token, student), 404);
  expect(await (await download(reportId, token)).text()).toBe(goodContent);
  await denied(await download(reportId, token), 404);

  const old = (await (await mint(reportId)).json()).data.token;
  const jobs = db.collection<{ _id: string; purpose: string }>('reportJobs');
  await jobs.updateOne({ _id: id }, { $set: { purpose: 'Financial' } });
  await denied(await mint(reportId), 404);
  await denied(await download(reportId, old), 404);
  await jobs.updateOne({ _id: id }, { $set: { purpose: 'Academic' } });

  const financialArtifact = randomUUID();
  const financialKey = id + '/' + financialArtifact + '.pdf';
  await db.collection<{ _id: string; [key: string]: unknown }>('reportArtifacts').insertOne({
    ...good,
    _id: financialArtifact,
    purpose: 'Financial',
    objectKey: financialKey,
    ...(await storeArtifact(
      financialKey,
      Buffer.from('Synthetic financial export ' + pkr(salary)),
    )),
  });
  await db
    .collection<ReportJob>('reportJobs')
    .updateOne({ _id: id }, { $push: { artifactIds: financialArtifact } });
  await denied(await mint(financialArtifact), 404);
  await denied(await download(financialArtifact, old), 404);

  const unknown = randomUUID();
  await db.collection<{ _id: string; [key: string]: unknown }>('reportJobs').insertOne({
    ...job,
    _id: unknown,
    purpose: 'Financial',
    query: { ...job.query, kind: 'FinancialSummary' },
    sectionLabel: 'Private collections ' + amount,
    dedupKey: randomUUID(),
  });
  const list = await reports(request('/api/reports/view', fresh), segments('view'));
  expect(list.status).toBe(200);
  const text = await list.text();
  expect(text).not.toContain(unknown);
  expect(text).toContain(reportId);
  expect(text).not.toContain(financialArtifact);
  expect(text).not.toContain(amount);
  await denied(
    await reports(request('/api/reports/view?focus=' + unknown, fresh), segments('view')),
    404,
  );
});

it('blocks direct and follow-up assistant finance reads, previews and revoked owner confirmations', async () => {
  for (const user of [principal, mixed]) {
    const listing = await assistant(request('/api/assistant', user));
    expect(listing.status).toBe(200);
    const tools = (await listing.json()).data.availableTools;
    expect(tools).not.toContain('getOwnFees');
    expect(tools).not.toContain('getClerkPendingRequests');
    await expect(
      runReadTool(user.context, 'getOwnFees', { from: period, to: period }),
    ).rejects.toMatchObject({ status: 403 });
    for (const fields of [
      { tool: 'getOwnFees' },
      { followUpTool: 'getOwnFees' },
      { tool: 'getClerkPendingRequests' },
    ]) {
      const response = await ask(
        request('/api/assistant', user, { message: 'Show fee collections', ...fields }),
      );
      const content = await response.json();
      expect([200, 403]).toContain(response.status);
      if (response.status === 200) expect(content.data.rows).toEqual([]);
      expect(JSON.stringify(content)).not.toContain(amount);
    }
    const academic = await ask(
      request('/api/assistant', user, {
        message: 'Show the overview',
        tool: 'getPrincipalOperationalSummary',
        from: period,
        to: period,
      }),
    );
    expect(academic.status).toBe(200);
    expect(await academic.text()).not.toMatch(/Finance ·|\bPKR\b|payrollAccrual/);
    const menu = await actions(request('/api/assistant/actions', user));
    expect((await menu.json()).data.allowed).not.toContain('reviewFeeRequest');
  }
  const plan = await proposePlan(
    clerk.context,
    {
      code: 'DEMO-PRIVATE-' + randomUUID().slice(0, 8),
      name: 'Synthetic approval preview',
      start: '2026-01-01',
      end: '2027-01-01',
      components: [{ label: 'Synthetic Tuition', amount }],
      syntheticOnly: true,
      paymentsAuthorized: true,
      reason,
    },
    randomUUID(),
  );
  const operation = {
    operation: 'Propose',
    payload: { tool: 'reviewFeeRequest', input: { id: plan.id, decision: approval } },
  };
  await denied(await act(request('/api/assistant/actions', principal, operation)));
  await denied(await act(request('/api/assistant/actions', mixed, operation)));
  const proposed = await act(request('/api/assistant/actions', owner, operation));
  expect(proposed.status).toBe(200);
  const preview = (await proposed.json()).data;
  expect(JSON.stringify(preview.preview)).toContain(amount);
  await revokeTestFinanceOwner(ownerId);
  const history = await actions(request('/api/assistant/actions', owner));
  expect(JSON.stringify((await history.json()).data.history)).not.toContain(preview.id);
  await denied(
    await act(
      request('/api/assistant/actions', owner, {
        operation: 'Confirm',
        payload: { id: preview.id, token: preview.token, confirm: true },
      }),
    ),
    404,
  );
  await denied(
    await payroll(request('/api/payroll/summary' + dateQuery, owner), segments('summary')),
  );
});

afterAll(async () => {
  const db = await database();
  await db.collection('registryRecords').deleteMany({ schoolId: 'synthetic-other-school' });
});
