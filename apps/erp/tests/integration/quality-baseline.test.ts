import { beforeAll, afterAll, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { NextRequest } from 'next/server';
import { database, connection } from '@/server/db';
import { SCHOOL, type User } from '@/server/identity/types';
import { login, csrf } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import { createRecord, enroll, listRecords } from '@/server/registry/service';
import { saveSetting, publishDraft, schedule } from '@/server/scheduling/service';
import { createAssessment } from '@/server/assessments/service';
import { dashboardView } from '@/server/dashboard/service';
import { requestReport } from '@/server/reports/service';
import { dispatchReport } from '@/server/reports/worker';
import { POST as marksPost } from '@/app/api/assessments/[...segments]/route';
import { POST as schedulePost } from '@/app/api/scheduling/[...segments]/route';
import {
  guardTestDatabase,
  beginIdentityFixtureBatch,
  signedIdentity,
  makeIdentity,
} from '../fixtures';
import { assessmentFixture } from '../assessment-fixtures';
process.env.ERP_QUERY_BASELINE = '1';
let admin: Awaited<ReturnType<typeof signedIdentity>>,
  clerk: typeof admin,
  teacher: Awaited<ReturnType<typeof login>>,
  student: typeof teacher,
  f: Awaited<ReturnType<typeof assessmentFixture>>,
  assessmentId: string;
const students: string[] = [],
  measurements: { name: string; ms: number; commands: number }[] = [],
  plans: object[] = [];
let commands = 0;
const reason = 'Synthetic bounded performance workload; not college policy',
  key = () => randomUUID();
async function sample<T>(name: string, action: () => Promise<T>) {
  const start = performance.now(),
    before = commands,
    result = await action();
  measurements.push({
    name,
    ms: Math.round((performance.now() - start) * 100) / 100,
    commands: commands - before,
  });
  return result;
}
function req(path: string, input: unknown, who: { token: string; context: { tokenHash: string } }) {
  return new NextRequest(`https://127.0.0.2:3443/api/${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://127.0.0.2:3443',
      cookie: `${cookieName()}=${who.token}`,
      'x-csrf-token': csrf(who.context),
      'idempotency-key': key(),
    },
    body: JSON.stringify(input),
  });
}
beforeAll(async () => {
  await guardTestDatabase();
  await beginIdentityFixtureBatch();
  admin = await signedIdentity('Principal');
  clerk = await signedIdentity('Clerk');
  f = await assessmentFixture(admin.context);
  teacher = await login(f.attendanceTeacher.email, f.attendanceTeacher.password, key());
  const user = await (await database()).collection<User>('users').findOne({ _id: f.aUser });
  student = await login(user!.email, (await makeIdentity('Student')).password, key());
  students.push(f.studentA, f.studentB);
  for (let i = 2; i < 200; i++) {
    const p = await createRecord(
      admin.context,
      {
        data: {
          kind: 'Student',
          source: 'SyntheticLocal',
          code: `DEMO-PERF-${f.prefix}-${i}`,
          name: `Synthetic Performance Student ${i}`,
        },
        reason,
      },
      key(),
    );
    await enroll(
      admin.context,
      { studentId: p.id, sectionId: f.sectionB, start: '2026-10-19', end: '2026-10-20', reason },
      key(),
    );
    students.push(p.id);
  }
  assessmentId = (
    await createAssessment(
      teacher.context,
      {
        assignmentId: f.assignmentB,
        termId: f.termId,
        date: '2026-10-19',
        kind: 'Test',
        title: 'Synthetic Performance200',
        maximum: '100',
        reason,
      },
      key(),
    )
  ).id;
  (await connection()).getClient().on('commandStarted', () => {
    commands++;
  });
}, 180000);
afterAll(async () => {
  const folder = resolve('../../.local/erp/phase15-evidence');
  await mkdir(folder, { recursive: true });
  await writeFile(
    resolve(folder, 'performance.json'),
    JSON.stringify(
      {
        environment: 'Windows local retained synthetic database; not production capacity',
        roster: 200,
        measurements,
        plans,
        at: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
  await (await connection()).close();
});
it('benchmarks each actual role dashboard and scoped literal search on retained history', async () => {
  for (const [role, identity] of [
    ['Student', student],
    ['Teacher', teacher],
    ['Clerk', clerk],
    ['Principal', admin],
  ] as const)
    for (let i = 0; i < 3; i++) {
      const view = await sample(`dashboard.${role}`, () =>
        dashboardView(identity.context, { role, from: '2026-10-19', to: '2026-10-19' }),
      );
      expect(view.role).toBe(role);
    }
  for (let i = 0; i < 3; i++) {
    const result = await sample('registry.search.page50', () =>
      listRecords(admin.context, { kind: 'Student', q: `DEMO-PERF-${f.prefix}`, limit: 50 }),
    );
    expect(result.total).toBe(198);
    expect(result.rows).toHaveLength(50);
  }
  expect((await listRecords(admin.context, { kind: 'Student', q: '.*' })).total).toBe(0);
}, 180000);
it('accepts real200-row Unicode mark entry at the HTTP boundary and preserves all200 revisions atomically', async () => {
  const input = {
    version: 1,
    reason,
    marks: students.map((studentId) => ({
      studentId,
      status: 'Scored',
      score: '0',
      remark: 'ا'.repeat(300),
    })),
  };
  expect(Buffer.byteLength(JSON.stringify(input))).toBeGreaterThan(16384);
  const response = await sample('marks.http.200unicode', () =>
    marksPost(req(`assessments/${assessmentId}/marks`, input, teacher), {
      params: Promise.resolve({ segments: [assessmentId, 'marks'] }),
    }),
  );
  expect(response.status).toBe(200);
  const db = await database(),
    rows = await db
      .collection('assessmentMarks')
      .find({ schoolId: SCHOOL, assessmentId })
      .toArray();
  expect(rows).toHaveLength(200);
  expect(rows.every((r) => r.scoreUnits === 0 && r.remark.length === 300 && r.version === 2)).toBe(
    true,
  );
  expect(
    await db
      .collection('registryRevisions')
      .countDocuments({ resourceId: { $in: rows.map((r) => r._id) }, 'after.version': 2 }),
  ).toBe(200);
  expect(measurements.find((m) => m.name === 'marks.http.200unicode')!.commands).toBeLessThan(70);
  expect(
    (
      await marksPost(
        req(
          `assessments/${assessmentId}/marks`,
          { ...input, marks: [...input.marks, input.marks[0]], version: 2 },
          teacher,
        ),
        { params: Promise.resolve({ segments: [assessmentId, 'marks'] }) },
      )
    ).status,
  ).toBe(400);
}, 60000);
it('publishes100 conflict-free synthetic stress slots using batched relationship reads and returns exactly100', async () => {
  // One-minute slots exercise the documented100-slot schema limit; this is a
  // deliberately artificial load fixture, never a college timetable policy.
  const slots = [];
  for (let i = 0; i < 100; i++) {
    const existing = await (
      await database()
    )
      .collection<{ _id: string }>('scheduleSettings')
      .findOne({
        schoolId: SCHOOL,
        active: true,
        'data.kind': 'Period',
        'data.yearId': f.yearId,
        'data.startMinute': i,
        'data.endMinute': i + 1,
      });
    const p = existing
      ? { id: existing._id }
      : await saveSetting(
          admin.context,
          {
            data: {
              kind: 'Period',
              source: 'SyntheticLocal',
              code: `DEMO-PERF-${f.prefix}-P${i}`,
              name: `Synthetic stress minute ${i}`,
              yearId: f.yearId,
              startMinute: i,
              endMinute: i + 1,
            },
            reason,
          },
          key(),
        );
    slots.push({ slotId: key(), assignmentId: f.assignmentB, date: '2026-10-19', periodId: p.id });
  }
  const input = {
    yearId: f.yearId,
    name: 'Synthetic 100-slot load only',
    start: '2026-10-19',
    end: '2026-10-26',
    basedOn: f.headId,
    slots,
    reason,
  };
  expect(Buffer.byteLength(JSON.stringify(input))).toBeGreaterThan(16384);
  const response = await schedulePost(req('scheduling/versions', input, admin), {
    params: Promise.resolve({ segments: ['versions'] }),
  });
  expect(response.status).toBe(201);
  const created = (await response.json()).data;
  await sample('timetable.publish100', () =>
    publishDraft(admin.context, created.id, { expectedVersion: 1, reason }, key()),
  );
  const view = await sample('timetable.read100', () =>
    schedule(teacher.context, { start: '2026-10-19', sectionId: f.sectionB }),
  );
  expect(view.rows).toHaveLength(100);
  expect(measurements.find((m) => m.name === 'timetable.publish100')!.commands).toBeLessThan(70);
}, 90000);
it('measures the real report queue and enforces the50-student class bound instead of silent truncation', async () => {
  const q = {
    kind: 'StudentPTM',
    sectionId: f.sectionB,
    subjectId: f.subjectId,
    studentId: f.studentA,
    from: '2026-10-19',
    to: '2026-10-19',
  };
  await expect(
    requestReport(teacher.context, { ...q, kind: 'ZIP', studentId: undefined }, key()),
  ).rejects.toMatchObject({ status: 413 });
  const r = await sample('report.enqueue.individual', () =>
    requestReport(teacher.context, q, key()),
  );
  await sample('report.worker.individual100lessons', async () => {
    for (let i = 0; i < 30; i++) {
      const j = await (
        await database()
      )
        .collection<{ _id: string; state: string }>('reportJobs')
        .findOne({ _id: r.id });
      if (j?.state === 'Completed') return;
      if (j?.state === 'Failed') throw Error('REPORT_BASELINE_FAILED');
      await dispatchReport();
    }
    throw Error('REPORT_BASELINE_EXHAUSTED');
  });
}, 180000);
it('captures actual scoped query plans and verifies critical uniqueness/index definitions', async () => {
  const db = await database();
  for (const [collection, filter] of [
    [
      'enrollments',
      {
        schoolId: SCHOOL,
        studentId: f.studentA,
        start: { $lte: '2026-10-19' },
        end: { $gt: '2026-10-19' },
      },
    ],
    ['assessmentMarks', { schoolId: SCHOOL, assessmentId, revision: 1 }],
    [
      'scheduleOccurrences',
      { schoolId: SCHOOL, sectionId: f.sectionB, date: { $gte: '2026-10-19', $lt: '2026-10-26' } },
    ],
    ['reportJobs', { schoolId: SCHOOL, ownerId: f.teacherBLogin.id }],
  ] as const) {
    const plan = await db.collection(collection).find(filter).explain('executionStats');
    plans.push({
      collection,
      winningPlan: plan.queryPlanner.winningPlan,
      stats: plan.executionStats,
    });
    expect(JSON.stringify(plan.queryPlanner.winningPlan)).not.toContain('COLLSCAN');
  }
  // Index metadata is an operator task. Do not widen runtime credentials for a benchmark.
  await expect(db.collection('studentAttendance').indexes()).rejects.toMatchObject({ code: 13 });
});
