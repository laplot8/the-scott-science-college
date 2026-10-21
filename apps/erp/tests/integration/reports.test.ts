import { beforeAll, afterAll, afterEach, it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { writeFile, mkdir, access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { unzipSync, strFromU8 } from 'fflate';
import { NextRequest } from 'next/server';
import { database, connection, previewTransaction } from '@/server/db';
import { buildSnapshot } from '@/server/reports/snapshot';
import type { Occurrence } from '@/server/scheduling/schema';
import type { AttendanceSession } from '@/server/attendance/schema';
import { login } from '@/server/identity/auth';
import { SCHOOL, type User, type RoleAssignment, type Session } from '@/server/identity/types';
import { cookieName } from '@/server/identity/cookies';
import { reportRequest, type ReportJob, type ReportArtifact } from '@/server/reports/schema';
import {
  requestReport,
  getSnapshot,
  mintDownload,
  downloadReport,
  releaseReport,
  retryReport,
  reportView,
  reportRoster,
  reportCatalog,
} from '@/server/reports/service';
import { dispatchReport, expireReports } from '@/server/reports/worker';
import { reportAnalytics } from '@/server/reports/analytics';
import * as render from '@/server/reports/render';
import { reportRoot, readArtifact, storeArtifact } from '@/server/reports/files';
import { financialSummary } from '@/server/payroll/expenses';
import { pkr } from '@/server/finance/money';
import { proposeAction, confirmAction } from '@/server/ai/actions';
import { GET, POST } from '@/app/api/reports/[[...segments]]/route';
import {
  guardTestDatabase,
  beginIdentityFixtureBatch,
  signedIdentity,
  makeIdentity,
} from '../fixtures';
import { reportFixture } from '../report-fixtures';
const key = () => randomUUID(),
  dates = { from: '2026-10-19', to: '2026-10-19' };
let admin: Awaited<ReturnType<typeof signedIdentity>>,
  reviewer: typeof admin,
  clerk: typeof admin,
  f: Awaited<ReturnType<typeof reportFixture>>,
  student: Awaited<ReturnType<typeof login>>,
  peer: typeof student,
  zipJob: ReportJob,
  zipArtifacts: ReportArtifact[];
const query = (kind = 'ZIP') => ({ kind, sectionId: f.sectionB, subjectId: f.subjectId, ...dates });
const job = async (id: string) =>
  (await (await database()).collection<ReportJob>('reportJobs').findOne({ _id: id }))!;
const artifacts = async (id: string) =>
  await (
    await database()
  )
    .collection<ReportArtifact>('reportArtifacts')
    .find({ jobId: id })
    .toArray();
async function processJob(id: string) {
  for (let i = 0; i < 30; i++) {
    const j = await job(id);
    if (!['Pending', 'Running'].includes(j.state)) return j;
    await dispatchReport();
  }
  throw Error('REPORT_DID_NOT_FINISH');
}
const evidence = resolve('../../.local/erp/phase14-evidence');
function pdfText(path: string) {
  const python =
    process.env.ERP_QA_PYTHON ??
    (process.platform === 'win32'
      ? 'C:/Users/IT/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
      : 'python3');
  return execFileSync(
    python,
    [
      '-c',
      'import sys, logging, pdfplumber; logging.getLogger("pdfminer").setLevel(logging.ERROR); r=pdfplumber.open(sys.argv[1]); print("\\n".join(p.extract_text(use_text_flow=True) for p in r.pages)); r.close()',
      path,
    ],
    { encoding: 'utf8', windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } },
  );
}
beforeAll(async () => {
  await guardTestDatabase();
  await beginIdentityFixtureBatch();
  admin = await signedIdentity('Principal');
  reviewer = await signedIdentity('Principal');
  clerk = await signedIdentity('Clerk');
  f = await reportFixture(admin.context);
  const db = await database(),
    password = (await makeIdentity('Student')).password;
  const a = await db.collection<User>('users').findOne({ _id: f.aUser }),
    b = await db.collection<User>('users').findOne({ _id: f.bUser });
  student = await login(a!.email, password, key());
  peer = await login(b!.email, password, key());
  await mkdir(evidence, { recursive: true });
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await (await connection()).close();
});
it('rejects anonymous/CSRF access, invalid periods and client authority fields', async () => {
  const params = (segments: string[] = []) => ({ params: Promise.resolve({ segments }) });
  expect((await GET(new NextRequest('https://127.0.0.2:3443/api/reports'), params())).status).toBe(
    401,
  );
  expect(
    (
      await POST(
        new NextRequest('https://127.0.0.2:3443/api/reports/request', {
          method: 'POST',
          headers: { cookie: `${cookieName()}=${f.teacher.token}`, origin: 'https://evil.invalid' },
          body: '{}',
        }),
        params(['request']),
      )
    ).status,
  ).toBe(403);
  for (const raw of [
    { ...query(), to: '2026-09-01' },
    { ...query(), to: '2026-12-01' },
    { ...query(), ownerId: admin.id },
    { ...query('StudentPTM') },
  ])
    expect(reportRequest.safeParse(raw).success).toBe(false);
  await expect(
    requestReport(f.teacher.context, { ...query(), from: '2027-01-01', to: '2027-01-01' }, key()),
  ).rejects.toThrow();
});
it('requires exact assigned section AND subject and separate named Clerk/Principal grants', async () => {
  for (const q of [
    { ...query(), sectionId: f.sectionA },
    { ...query(), subjectId: f.subjectB },
    { ...query(), subjectId: undefined },
  ])
    await expect(requestReport(f.teacher.context, q, key())).rejects.toThrow();
  await expect(requestReport(student.context, query(), key())).rejects.toMatchObject({
    status: 403,
  });
  await expect(requestReport(clerk.context, query(), key())).rejects.toMatchObject({ status: 403 });
  const limited = await signedIdentity('Principal', { actions: ['profile.read'] });
  await expect(reportView(limited.context)).rejects.toMatchObject({ status: 403 });
  await expect(requestReport(limited.context, query(), key())).rejects.toMatchObject({
    status: 403,
  });
  expect(
    (
      await reportRoster(f.teacher.context, {
        sectionId: f.sectionB,
        subjectId: f.subjectId,
        ...dates,
        search: '.*',
      })
    ).total,
  ).toBe(0);
  expect(
    (
      await reportRoster(f.teacher.context, {
        sectionId: f.sectionB,
        subjectId: f.subjectId,
        ...dates,
      })
    ).total,
  ).toBe(2);
  expect(
    (await reportCatalog(f.teacher.context, { kind: 'GradeSection', search: f.prefix })).rows.map(
      (r) => r.id,
    ),
  ).toContain(f.sectionB);
});
it('deduplicates concurrent requests and preserves an encrypted, source-derived zero/missing snapshot', async () => {
  const [a, b] = await Promise.all([
    requestReport(f.teacher.context, query(), key()),
    requestReport(f.teacher.context, query(), key()),
  ]);
  expect(a.id).toBe(b.id);
  zipJob = await job(a.id);
  const data = await getSnapshot(await database(), zipJob);
  expect(data.students).toHaveLength(2);
  expect(data.students.find((s) => s.id === f.studentA)!.marks[0]).toMatchObject({
    status: 'Scored',
    score: '0.00',
    maximum: '100.00',
  });
  expect(data.students.find((s) => s.id === f.studentB)!.marks[0]).toMatchObject({
    status: 'NotRecorded',
    score: null,
  });
  expect(data.students.find((s) => s.id === f.studentB)!.attendance[0].status).toBe('Absent');
  expect(data.students.every((s) => s.assignments.length === 0)).toBe(true);
  const encrypted = await (
    await database()
  )
    .collection<{ _id: string; encrypted: string }>('reportSnapshots')
    .findOne({ _id: zipJob.snapshotId });
  expect(encrypted!.encrypted).not.toContain(data.students[0].name);
  expect(JSON.stringify(data)).not.toMatch(/guardianContact|salaryMinor|passwordHash/);
  const html = await render.reportHtml(data, zipJob, 'StudentPDF', data.students[0]);
  expect(html).not.toContain('<script>ignore');
  expect(html).toContain('&lt;script&gt;');
});
it('generates actual ZIP with one correct PDF per eligible student and collision-safe filenames', async () => {
  zipJob = await processJob(zipJob._id);
  expect(zipJob).toMatchObject({ state: 'Completed', progress: 2, total: 2, failures: [] });
  zipArtifacts = await artifacts(zipJob._id);
  expect(zipArtifacts.filter((a) => a.kind === 'StudentPDF')).toHaveLength(2);
  const zip = zipArtifacts.find((a) => a.kind === 'ZIP')!,
    bytes = await readArtifact(zip.objectKey, zip.hash, zip.bytes),
    entries = unzipSync(bytes);
  expect(Object.keys(entries).sort()).toEqual([
    'snapshot.txt',
    'student-001.pdf',
    'student-002.pdf',
  ]);
  expect(strFromU8(entries['snapshot.txt'])).toContain(zipJob.snapshotHash);
  for (const a of zipArtifacts.filter((a) => a.kind === 'StudentPDF')) {
    const bytes = await readArtifact(a.objectKey, a.hash, a.bytes),
      path = resolve(
        evidence,
        a.studentId === f.studentA ? 'individual-zero.pdf' : 'individual-missing.pdf',
      );
    await writeFile(path, bytes);
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    const text = pdfText(path),
      data = await getSnapshot(await database(), zipJob),
      own = data.students.find((s) => s.id === a.studentId)!;
    expect(text).toContain(own.code);
    expect(text).not.toContain(data.students.find((s) => s.id !== a.studentId)!.code);
    expect(text).toContain('Not recorded');
    expect(text).toContain('SYNTHETIC LOCAL');
    if (a.studentId === f.studentA) {
      expect(text).toContain('0.00');
      expect(text).toContain('Synthetic remark');
    }
  }
}, 60000);
it('protects downloads with current scope, independent release, own-student access and single-use session-bound grants', async () => {
  const own = zipArtifacts.find((a) => a.studentId === f.studentA)!,
    other = zipArtifacts.find((a) => a.studentId === f.studentB)!,
    zip = zipArtifacts.find((a) => a.kind === 'ZIP')!;
  await expect(mintDownload(student.context, { artifactId: own._id })).rejects.toMatchObject({
    status: 404,
  });
  await expect(
    releaseReport(f.teacher.context, zipJob._id, { version: zipJob.version, confirm: true }, key()),
  ).rejects.toMatchObject({ status: 403 });
  await releaseReport(
    reviewer.context,
    zipJob._id,
    { version: zipJob.version, confirm: true },
    key(),
  );
  const grant = await mintDownload(student.context, { artifactId: own._id });
  await expect(downloadReport(peer.context, own._id, grant.token)).rejects.toMatchObject({
    status: 404,
  });
  const downloaded = await downloadReport(student.context, own._id, grant.token);
  expect(downloaded.bytes.subarray(0, 5).toString()).toBe('%PDF-');
  await expect(downloadReport(student.context, own._id, grant.token)).rejects.toMatchObject({
    status: 404,
  });
  await expect(mintDownload(student.context, { artifactId: other._id })).rejects.toMatchObject({
    status: 404,
  });
  await expect(mintDownload(student.context, { artifactId: zip._id })).rejects.toMatchObject({
    status: 404,
  });
  expect((await reportView(student.context)).ownReports.map((a) => a.id)).toContain(own._id);
  const stale = await mintDownload(f.teacher.context, { artifactId: own._id });
  const db = await database();
  await db
    .collection<{ _id: string; revoked: boolean }>('scopeAssignments')
    .updateOne({ _id: f.assignmentB }, { $set: { revoked: true } });
  try {
    await expect(downloadReport(f.teacher.context, own._id, stale.token)).rejects.toMatchObject({
      status: 403,
    });
  } finally {
    await db
      .collection<{ _id: string; revoked: boolean }>('scopeAssignments')
      .updateOne({ _id: f.assignmentB }, { $set: { revoked: false } });
  }
});
it('creates real combined PDF and class summary, rejects self-release and exposes reconciled Principal analytics only', async () => {
  for (const kind of ['CombinedPDF', 'ClassSummary']) {
    const created = await requestReport(admin.context, query(kind), key()),
      completed = await processJob(created.id);
    expect(completed.state).toBe('Completed');
    await expect(
      releaseReport(
        admin.context,
        completed._id,
        { version: completed.version, confirm: true },
        key(),
      ),
    ).rejects.toMatchObject({ status: 403 });
    const a = (await artifacts(created.id)).find((a) => a.kind === kind)!,
      path = resolve(evidence, kind === 'CombinedPDF' ? 'combined.pdf' : 'class-summary.pdf');
    await writeFile(path, await readArtifact(a.objectKey, a.hash, a.bytes));
    const text = pdfText(path);
    expect(text.replace(/\s+/g, '')).toContain(f.studentACode);
    expect(text.replace(/\s+/g, '')).toContain(f.studentBCode);
  }
  await expect(reportAnalytics(f.teacher.context, dates)).rejects.toMatchObject({ status: 403 });
  const metrics = await reportAnalytics(admin.context, { ...dates, sectionId: f.sectionB });
  expect(metrics.trends).toMatchObject([{ recordedRows: 2, present: 1, absent: 1 }]);
  expect(metrics.performance).toMatchObject([
    { scored: 1, notRecorded: 1, recordedPoints: '0.00', maximumForScoredEntries: '100.00' },
  ]);
  const source = await financialSummary(admin.context, dates);
  for (const [k, v] of Object.entries(source))
    if (typeof v === 'string' && /^-?\d+$/.test(v)) expect(metrics.finance![k]).toBe(pkr(v));
}, 90000);
it('shows partial failure, withholds bundles/release, safely retries the immutable snapshot and caps attempts', async () => {
  const created = await requestReport(
      f.teacher.context,
      { ...query('CombinedPDF'), language: 'en' },
      key(),
    ),
    original = render.createPdfRenderer;
  vi.spyOn(render, 'createPdfRenderer').mockImplementation(async () => {
    const real = await original();
    let i = 0;
    return {
      ...real,
      pdf: async (...args) => {
        if (++i === 1) throw Error('SYNTHETIC_RENDER_FAILURE');
        return real.pdf(...args);
      },
    };
  });
  const partial = await processJob(created.id);
  expect(partial).toMatchObject({
    state: 'Completed',
    failures: [{ code: 'STUDENT_PDF_FAILED' }],
    progress: 2,
  });
  expect((await artifacts(created.id)).map((a) => a.kind)).toEqual(['StudentPDF']);
  await expect(
    releaseReport(
      reviewer.context,
      partial._id,
      { version: partial.version, confirm: true },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  vi.restoreAllMocks();
  await retryReport(f.teacher.context, partial._id, { version: partial.version }, key());
  const retried = await processJob(partial._id);
  expect(retried).toMatchObject({
    state: 'Completed',
    failures: [],
    attempt: 2,
    snapshotHash: partial.snapshotHash,
  });
  const db = await database();
  await db
    .collection<ReportJob>('reportJobs')
    .updateOne({ _id: partial._id }, { $set: { state: 'Failed', attempt: 3 } });
  await expect(
    retryReport(f.teacher.context, partial._id, { version: retried.version }, key()),
  ).rejects.toMatchObject({ status: 409 });
}, 60000);
it('commits an AI report proposal only after confirmation, with a real queued job and receipt', async () => {
  const db = await database(),
    ownerId = (await db.collection<User>('users').findOne({ email: f.attendanceTeacher.email }))!
      ._id,
    before = await db.collection<ReportJob>('reportJobs').countDocuments({
      ownerId,
    });
  const p = await proposeAction(f.teacher.context, {
    tool: 'requestScopedReport',
    input: { ...query('StudentPTM'), studentId: f.studentA },
  });
  expect(await db.collection<ReportJob>('reportJobs').countDocuments({ ownerId })).toBe(before);
  const receipt = await confirmAction(f.teacher.context, {
    id: p.id,
    token: p.token,
    confirm: true,
  });
  expect((await job(receipt.resourceId)).state).toBe('Pending');
  expect(before).toBeGreaterThan(0);
  await processJob(receipt.resourceId);
}, 60000);
it('permits only explicitly delegated Clerk report generation and requires fresh independent release MFA', async () => {
  const db = await database();
  await db.collection<RoleAssignment>('roleAssignments').updateOne(
    { userId: clerk.id, roleId: 'Clerk' },
    {
      $push: {
        grants: {
          $each: [
            { action: 'report.generate', scope: 'office', fields: ['basic'] },
            { action: 'report.read', scope: 'office', fields: ['basic'] },
          ],
        },
      },
    },
  );
  const created = await requestReport(
      clerk.context,
      { ...query('StudentPTM'), studentId: f.studentB },
      key(),
    ),
    completed = await processJob(created.id);
  expect(completed.state).toBe('Completed');
  await db
    .collection<Session>('sessions')
    .updateOne(
      { _id: reviewer.context.tokenHash },
      { $set: { mfaVerifiedAt: new Date(Date.now() - 360000) } },
    );
  try {
    await expect(
      releaseReport(
        reviewer.context,
        completed._id,
        { version: completed.version, confirm: true },
        key(),
      ),
    ).rejects.toMatchObject({ status: 403 });
  } finally {
    await db
      .collection<Session>('sessions')
      .updateOne({ _id: reviewer.context.tokenHash }, { $set: { mfaVerifiedAt: new Date() } });
  }
  await releaseReport(
    reviewer.context,
    completed._id,
    { version: completed.version, confirm: true },
    key(),
  );
  const art = (await artifacts(created.id))[0],
    grant = await mintDownload(peer.context, { artifactId: art._id });
  const peerUser = await db.collection<User>('users').findOne({ _id: f.bUser }),
    password = (await makeIdentity('Student')).password,
    anotherSession = await login(peerUser!.email, password, key());
  await expect(downloadReport(anotherSession.context, art._id, grant.token)).rejects.toMatchObject({
    status: 404,
  });
  expect(
    (await downloadReport(peer.context, art._id, grant.token)).bytes.subarray(0, 5).toString(),
  ).toBe('%PDF-');
}, 60000);
it('bounds dispatch concurrency and recovers a failed attempt against exactly the same snapshot', async () => {
  const created = await requestReport(
      admin.context,
      { ...query('StudentPTM'), studentId: f.studentB, language: 'en' },
      key(),
    ),
    db = await database();
  await db
    .collection<{ _id: string; leaseUntil: Date; owner: string }>('reportWorkerLocks')
    .updateOne(
      { _id: SCHOOL },
      { $set: { leaseUntil: new Date(Date.now() + 60000), owner: 'synthetic-lock-check' } },
    );
  try {
    expect(await dispatchReport()).toBe(false);
    expect((await job(created.id)).state).toBe('Pending');
  } finally {
    await db
      .collection<{ _id: string; leaseUntil: Date }>('reportWorkerLocks')
      .updateOne({ _id: SCHOOL }, { $set: { leaseUntil: new Date(0) } });
  }
  vi.spyOn(render, 'createPdfRenderer').mockRejectedValueOnce(
    Error('Synthetic renderer unavailable'),
  );
  const failed = await processJob(created.id);
  expect(failed).toMatchObject({
    state: 'Failed',
    attempt: 1,
    artifactIds: [],
    failures: [{ code: 'REPORT_GENERATION_UNAVAILABLE' }],
  });
  vi.restoreAllMocks();
  await retryReport(admin.context, created.id, { version: failed.version }, key());
  expect(await processJob(created.id)).toMatchObject({
    state: 'Completed',
    attempt: 2,
    snapshotHash: failed.snapshotHash,
  });
}, 60000);
it('reclaims crashed expired leases and fails an exhausted crashed job without duplicate artifacts', async () => {
  const created = await requestReport(
      admin.context,
      { ...query('StudentPTM'), studentId: f.studentA, language: 'en' },
      key(),
    ),
    db = await database();
  await db
    .collection<ReportJob>('reportJobs')
    .updateOne(
      { _id: created.id },
      { $set: { state: 'Running', attempt: 1, leaseUntil: new Date(0), leaseId: key() } },
    );
  const recovered = await processJob(created.id);
  expect(recovered).toMatchObject({ state: 'Completed', attempt: 2 });
  expect((await artifacts(created.id)).filter((a) => a.kind === 'StudentPDF')).toHaveLength(1);
  await db
    .collection<ReportJob>('reportJobs')
    .updateOne(
      { _id: created.id },
      { $set: { state: 'Running', attempt: 3, leaseUntil: new Date(0), leaseId: key() } },
    );
  await dispatchReport();
  expect(await job(created.id)).toMatchObject({
    state: 'Failed',
    failures: [{ code: 'ATTEMPTS_EXHAUSTED' }],
  });
}, 60000);
it('retains a frozen source snapshot when later source records change and rejects worker authority revoked after enqueue', async () => {
  const db = await database(),
    frozen = await getSnapshot(db, zipJob),
    isolated = await signedIdentity('Principal'),
    created = await requestReport(
      isolated.context,
      { ...query('StudentPTM'), studentId: f.studentA },
      key(),
    );
  await db
    .collection<User>('users')
    .updateOne(
      { _id: isolated.id },
      { $set: { enabled: false }, $inc: { authorizationVersion: 1, fence: 1 } },
    );
  const failed = await processJob(created.id);
  expect(failed).toMatchObject({
    state: 'Failed',
    artifactIds: [],
    failures: [{ code: 'AUTHORIZATION_UNAVAILABLE' }],
  });
  expect(await getSnapshot(db, zipJob)).toEqual(frozen);
  await expect(
    reportAnalytics(
      (await signedIdentity('Principal', { actions: ['profile.read'] })).context,
      dates,
    ),
  ).rejects.toMatchObject({ status: 403 });
});
it('does not double-count a republished lesson beside retained attendance and blocks ambiguous retained sessions', async () => {
  const q = reportRequest.parse(query());
  await previewTransaction(async (db, tx) => {
    const old = (await db
        .collection<Occurrence>('scheduleOccurrences')
        .findOne({ _id: f.lessonId }, { session: tx }))!,
      replacement = { ...old, _id: key(), slotId: key() };
    await db.collection<Occurrence>('scheduleOccurrences').insertOne(replacement, { session: tx });
    const data = await buildSnapshot(admin.context, q, db, tx);
    expect(data.students.every((s) => s.attendance.length === 1)).toBe(true);
    const session = (await db
      .collection<AttendanceSession>('attendanceSessions')
      .findOne({ occurrenceId: f.lessonId }, { session: tx }))!;
    await db
      .collection<AttendanceSession>('attendanceSessions')
      .insertOne({ ...session, _id: key(), occurrenceId: replacement._id }, { session: tx });
    await expect(buildSnapshot(admin.context, q, db, tx)).rejects.toMatchObject({
      code: 'REPORT_AMBIGUOUS_ATTENDANCE',
      status: 409,
    });
    const frozen = await getSnapshot(db, zipJob, tx);
    await db
      .collection<{ _id: string; data: { name: string } }>('registryRecords')
      .updateOne(
        { _id: f.studentA },
        { $set: { 'data.name': 'Synthetic Renamed Source' } },
        { session: tx },
      );
    expect(await getSnapshot(db, zipJob, tx)).toEqual(frozen);
  });
});
it('refuses corrupt objects and traversal, expires access and deletes only generated files while retaining snapshots', async () => {
  await expect(storeArtifact('../source.pdf', Buffer.from('x'))).rejects.toMatchObject({
    status: 404,
  });
  const a = zipArtifacts.find((a) => a.studentId === f.studentA)!;
  await expect(readArtifact(a.objectKey, '0'.repeat(64), a.bytes)).rejects.toMatchObject({
    status: 410,
  });
  const db = await database(),
    grants = db.collection<{ _id: string; hash: string; expiresAt: Date }>('reportDownloadGrants');
  const g = await mintDownload(student.context, { artifactId: a._id });
  await grants.updateMany({ actorId: f.aUser }, { $set: { expiresAt: new Date(0) } });
  await expect(downloadReport(student.context, a._id, g.token)).rejects.toMatchObject({
    status: 404,
  });
  await db
    .collection<ReportJob>('reportJobs')
    .updateOne({ _id: zipJob._id }, { $set: { expiresAt: new Date(0) } });
  await expect(mintDownload(student.context, { artifactId: a._id })).rejects.toMatchObject({
    status: 410,
  });
  await expireReports();
  expect((await job(zipJob._id)).state).toBe('Expired');
  await expect(access(resolve(reportRoot(), a.objectKey))).rejects.toThrow();
  expect((await getSnapshot(db, await job(zipJob._id))).students).toHaveLength(2);
});
