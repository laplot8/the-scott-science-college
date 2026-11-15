import { afterAll, beforeAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { GET, POST, PATCH } from '@/app/api/scheduling/[...segments]/route';
import { connection, database } from '@/server/db';
import { cookieName } from '@/server/identity/cookies';
import { csrf, login } from '@/server/identity/auth';
import {
  saveSetting,
  settings,
  choices,
  createDraft,
  publishDraft,
  editDraft,
  restoreVersion,
  schedule,
  availableReplacementTeachers,
  bindAssignment,
} from '@/server/scheduling/service';
import { retireAllocation } from '@/server/registry/service';
import type { Timetable, Setting, LessonSlot, Occurrence } from '@/server/scheduling/schema';
import type { RegistryRecord } from '@/server/registry/schema';
import { signedIdentity, guardTestDatabase } from '../fixtures';
import { schedulingFixture } from '../scheduling-fixtures';
type Signed = Awaited<ReturnType<typeof signedIdentity>>;
let admin: Signed, f: Awaited<ReturnType<typeof schedulingFixture>>;
beforeAll(async () => {
  await guardTestDatabase();
  admin = await signedIdentity('Principal');
  f = await schedulingFixture(admin.context);
});
afterAll(async () => {
  await (await connection()).close();
});
async function current() {
  return (await database()).collection<Timetable>('timetableVersions').findOne({
    schoolId: 'scott-local-demo',
    state: 'Published',
    start: '2026-10-19',
    end: '2026-10-26',
  });
}
async function draft(slots: LessonSlot[], basedOn?: string) {
  const head = await current();
  return createDraft(
    admin.context,
    {
      yearId: f.yearId,
      name: `Synthetic Test Timetable ${randomUUID().slice(0, 8)}`,
      start: '2026-10-19',
      end: '2026-10-26',
      slots,
      basedOn: basedOn ?? head?._id,
      reason: 'Synthetic timetable change',
    },
    randomUUID(),
  );
}
async function api(
  path: string,
  method: string,
  signed: Pick<Signed, 'token' | 'context'>,
  input?: unknown,
  headers: Record<string, string> = {},
) {
  const req = new NextRequest(`https://127.0.0.2:3443/api/scheduling/${path}`, {
    method,
    headers: {
      origin: 'https://127.0.0.2:3443',
      'content-type': 'application/json',
      cookie: `${cookieName()}=${signed.token}`,
      'x-csrf-token': csrf(signed.context),
      'idempotency-key': randomUUID(),
      ...headers,
    },
    ...(input === undefined ? {} : { body: JSON.stringify(input) }),
  });
  return (method === 'GET' ? GET : method === 'PATCH' ? PATCH : POST)(req, {
    params: Promise.resolve({ segments: path.split('?')[0].split('/') }),
  });
}
it('published occurrences are immutable and adjacent periods do not collide', async () => {
  const db = await database(),
    rows = await db
      .collection<Occurrence>('scheduleOccurrences')
      .find({ versionId: f.headId })
      .toArray();
  expect(rows).toHaveLength(2);
  expect(rows[0].timezone).toBe('Asia/Karachi');
  await expect(
    db
      .collection<Occurrence>('scheduleOccurrences')
      .updateOne({ _id: rows[0]._id }, { $set: { teacherName: 'forged' } }),
  ).rejects.toMatchObject({ code: 13 });
});
it('teacher, section and room collision attempts fail without partial publication', async () => {
  const before = (await current())!;
  const sameTeacher = [f.slots[0], { ...f.slots[0], slotId: randomUUID() }],
    sameRoom = [f.slots[0], { ...f.slots[1], periodId: f.period1, slotId: randomUUID() }];
  const sameSection = [
    f.slots[0],
    {
      slotId: randomUUID(),
      assignmentId: f.assignmentSameSection,
      date: '2026-10-19',
      periodId: f.period1,
    },
  ];
  for (const slots of [sameTeacher, sameRoom, sameSection]) {
    const d = await draft(slots);
    await expect(
      publishDraft(
        admin.context,
        d.id,
        { expectedVersion: 1, reason: 'Collision must not publish' },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect((await current())?._id).toBe(before._id);
    expect(
      await (
        await database()
      )
        .collection('scheduleOccurrences')
        .countDocuments({ versionId: d.id }),
    ).toBe(0);
  }
});
it('holiday, missing calendar, invalid assignment and out-of-window references cannot publish', async () => {
  for (const slot of [
    { ...f.slots[0], date: '2026-10-20' },
    { ...f.slots[0], date: '2026-10-21' },
    { ...f.slots[0], assignmentId: randomUUID() },
  ]) {
    const d = await draft([slot]);
    await expect(
      publishDraft(
        admin.context,
        d.id,
        { expectedVersion: 1, reason: 'Invalid lesson refusal' },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ status: 409 });
  }
  await expect(draft([{ ...f.slots[0], date: '2026-10-26' }])).rejects.toMatchObject({
    status: 409,
  });
});
it('closed academic year and disabled teacher are rechecked at publication', async () => {
  const db = await database(),
    year = await db.collection<RegistryRecord>('registryRecords').findOne({ _id: f.yearId });
  if (!year) throw Error('Fixture missing');
  const d = await draft(f.slots);
  await db
    .collection<RegistryRecord>('registryRecords')
    .updateOne({ _id: f.yearId }, { $set: { 'data.state': 'Closed' } });
  try {
    await expect(
      publishDraft(
        admin.context,
        d.id,
        { expectedVersion: 1, reason: 'Closed calendar refusal' },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ status: 409 });
  } finally {
    await db.collection<RegistryRecord>('registryRecords').replaceOne({ _id: f.yearId }, year);
  }
  await db
    .collection<{ _id: string; enabled: boolean }>('users')
    .updateOne({ _id: f.teacherUser }, { $set: { enabled: false } });
  try {
    await expect(
      publishDraft(
        admin.context,
        d.id,
        { expectedVersion: 1, reason: 'Disabled teacher refusal' },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ status: 409 });
  } finally {
    await db
      .collection<{ _id: string; enabled: boolean }>('users')
      .updateOne({ _id: f.teacherUser }, { $set: { enabled: true } });
  }
});
it('optimistic draft versions reject stale edits and published rows cannot be edited', async () => {
  const d = await draft([]),
    input = {
      expectedVersion: 1,
      name: 'Synthetic Revised Draft',
      slots: f.slots,
      reason: 'Synthetic draft correction',
    };
  const result = await Promise.allSettled([
    editDraft(admin.context, d.id, input, randomUUID()),
    editDraft(admin.context, d.id, input, randomUUID()),
  ]);
  expect(result.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  await expect(
    editDraft(admin.context, f.headId, { ...input, expectedVersion: 2 }, randomUUID()),
  ).rejects.toMatchObject({ status: 409 });
});
it('competing publications from one head have exactly one winner and retain both histories', async () => {
  const head = (await current())!,
    a = await draft(f.slots, head._id),
    b = await draft(f.slots, head._id);
  const results = await Promise.allSettled([
    publishDraft(
      admin.context,
      a.id,
      { expectedVersion: 1, reason: 'Concurrent publication A' },
      randomUUID(),
    ),
    publishDraft(
      admin.context,
      b.id,
      { expectedVersion: 1, reason: 'Concurrent publication B' },
      randomUUID(),
    ),
  ]);
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  const db = await database();
  expect(
    (await db.collection<Timetable>('timetableVersions').findOne({ _id: head._id }))?.state,
  ).toBe('Superseded');
  expect(await db.collection('scheduleOccurrences').countDocuments({ versionId: head._id })).toBe(
    2,
  );
});
it('restore creates a newly validated publication without rewriting the original', async () => {
  const head = (await current())!,
    db = await database(),
    before = await db
      .collection<Occurrence>('scheduleOccurrences')
      .find({ versionId: f.headId })
      .toArray();
  const restored = await restoreVersion(
    admin.context,
    f.headId,
    {
      currentId: head._id,
      expectedVersion: head.version,
      reason: 'Restore synthetic prior lessons',
    },
    randomUUID(),
  );
  expect(restored.id).not.toBe(f.headId);
  expect(
    await db.collection<Occurrence>('scheduleOccurrences').find({ versionId: f.headId }).toArray(),
  ).toEqual(before);
  expect((await current())?._id).toBe(restored.id);
});
it('student schedules resolve dated membership, teacher own lessons, Clerk operational read', async () => {
  const student = await login((await dbUser(f.aUser)).email, await fixturePassword(), randomUUID());
  const rows = await schedule(student.context, { start: '2026-10-19' });
  expect(rows.rows.length).toBeGreaterThan(0);
  expect(rows.rows.every((r) => r.sectionId === f.sectionB)).toBe(true);
  await expect(
    schedule(student.context, { start: '2026-10-19', sectionId: f.sectionA }),
  ).rejects.toMatchObject({ status: 403 });
  const teacher = await login(
    (await dbUser(f.teacherUser)).email,
    await fixturePassword(),
    randomUUID(),
  );
  expect(
    (await schedule(teacher.context, { start: '2026-10-19' })).rows.every(
      (r) => r.teacherId === f.teacherId,
    ),
  ).toBe(true);
  await expect(
    schedule(teacher.context, { start: '2026-10-19', teacherId: f.teacherB }),
  ).rejects.toMatchObject({ status: 403 });
  const clerk = await signedIdentity('Clerk');
  expect((await schedule(clerk.context, { start: '2026-10-19' })).rows).toHaveLength(2);
  expect(
    (
      await api('settings', 'POST', teacher, {
        data: {
          kind: 'Room',
          code: 'DEMO-FORGED-ROOM',
          name: 'Synthetic Forbidden Room',
          source: 'SyntheticLocal',
        },
        reason: 'Unauthorized direct edit',
      })
    ).status,
  ).toBe(403);
});
async function dbUser(id: string) {
  const u = await (
    await database()
  )
    .collection<{ _id: string; email: string }>('users')
    .findOne({ _id: id });
  if (!u) throw Error('Fixture missing');
  return u;
}
async function fixturePassword() {
  const u = await signedIdentity('Student');
  return u.password;
}
it('replacement lookup excludes busy, absent, unavailable, unknown and date-unqualified candidates without writing', async () => {
  const db = await database(),
    before = await db.collection('scopeAssignments').countDocuments({});
  const result = await availableReplacementTeachers(
    admin.context,
    f.sectionA,
    f.period1,
    '2026-10-19',
    f.subjectId,
  );
  const candidate = (id: string) => result.candidates.find((c) => c.teacherId === id)!;
  expect(candidate(f.teacherId).reasons).toContain('Busy');
  expect(candidate(f.absent).reasons).toContain('Absent');
  expect(candidate(f.unavailable).reasons).toContain('Unavailable');
  expect(candidate(f.unknown).reasons).toContain('AvailabilityNotRecorded');
  expect(candidate(f.free).available).toBe(true);
  expect(candidate(f.dated).available).toBe(true);
  const later = await availableReplacementTeachers(
    admin.context,
    f.sectionA,
    f.period1,
    '2026-10-26',
    f.subjectId,
  );
  expect(later.candidates.find((c) => c.teacherId === f.dated)?.reasons).toContain(
    'UnqualifiedForDate',
  );
  expect(await db.collection('scopeAssignments').countDocuments({})).toBe(before);
  expect(result.readOnly).toBe(true);
});
it('period/calendar edits cannot rewrite current publication and invalid time ranges fail', async () => {
  const db = await database(),
    p = await db.collection<Setting>('scheduleSettings').findOne({ _id: f.period1 });
  if (!p) throw Error('Fixture missing');
  await expect(
    saveSetting(
      admin.context,
      { data: p.data, active: false, expectedVersion: p.version, reason: 'Archive current period' },
      randomUUID(),
      p._id,
    ),
  ).rejects.toMatchObject({ status: 409 });
  await expect(
    saveSetting(
      admin.context,
      {
        data: { ...p.data, code: `DEMO-BAD-${f.prefix}`, startMinute: 600, endMinute: 540 },
        reason: 'Invalid local clock interval',
      },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
});
it('missing explicit scheduler grants, CSRF and forged filters cannot mutate or reveal availability', async () => {
  const limited = await signedIdentity('Principal', { actions: ['schedule.read'] });
  expect(
    (
      await api('versions', 'POST', limited, {
        yearId: f.yearId,
        name: 'Synthetic Forbidden Draft',
        start: '2026-10-19',
        end: '2026-10-26',
        slots: [],
        reason: 'Unauthorized create attempt',
      })
    ).status,
  ).toBe(403);
  expect(
    (
      await api(
        `replacement-candidates?sectionId=${f.sectionA}&periodId=${f.period1}&date=2026-10-19&subjectId=${f.subjectId}`,
        'GET',
        limited,
      )
    ).status,
  ).toBe(403);
  expect((await api('settings', 'POST', admin, {}, { 'x-csrf-token': 'forged' })).status).toBe(403);
  expect((await api('week?start=2026-99-99', 'GET', admin)).status).toBe(400);
});
it('eligibility mismatch and revoked assignment block new publication and scoped reads', async () => {
  await expect(
    bindAssignment(
      admin.context,
      {
        allocationId: f.assignmentB,
        eligibilityId: f.eligibilityA,
        expectedVersion: 2,
        reason: 'Wrong teacher proof',
      },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  const d = await draft(f.slots);
  await retireAllocation(
    admin.context,
    f.allocationId,
    { expectedVersion: 2, reason: 'Revoke synthetic published allocation' },
    randomUUID(),
  );
  await expect(
    publishDraft(
      admin.context,
      d.id,
      { expectedVersion: 1, reason: 'Revoked assignment refusal' },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
});

it('retained settings history cannot silently hide core period selectors after two hundred records', async () => {
  await guardTestDatabase();
  const db = await database(),
    codes = Array.from(
      { length: 203 },
      (_, n) => `DEMO-PICKER-HISTORY-${String(n).padStart(3, '0')}`,
    );
  const existing = await db
      .collection<Setting>('scheduleSettings')
      .find({ schoolId: 'scott-local-demo', 'data.code': { $in: codes } })
      .toArray(),
    found = new Set(existing.map((s) => s.data.code));
  const missing = codes
    .filter((code) => !found.has(code))
    .map((code) => ({
      _id: randomUUID(),
      schoolId: 'scott-local-demo',
      data: {
        kind: 'Room' as const,
        source: 'SyntheticLocal' as const,
        code,
        name: `Synthetic retained selector history ${code.slice(-3)}`,
      },
      active: false,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
  if (missing.length) await db.collection<Setting>('scheduleSettings').insertMany(missing);
  const periods = await settings(admin.context, { kind: 'Period' });
  expect(periods.rows.find((s) => s._id === f.period1)?.data.kind).toBe('Period');
  expect(periods.rows.find((s) => s._id === f.period2)?.data.kind).toBe('Period');
  const first = await settings(admin.context, { kind: 'Room', search: 'PICKER-HISTORY' });
  expect(first.total).toBe(203);
  expect(first.rows).toHaveLength(100);
  expect(first.nextCursor).toBeTruthy();
  const second = await settings(admin.context, {
    kind: 'Room',
    search: 'PICKER-HISTORY',
    after: first.nextCursor!,
  });
  expect(new Set([...first.rows, ...second.rows].map((r) => r._id)).size).toBe(200);
  const last = await settings(admin.context, {
    kind: 'Room',
    search: 'PICKER-HISTORY',
    after: second.nextCursor!,
  });
  expect(last.rows).toHaveLength(3);
  expect(last.nextCursor).toBeNull();
});
it('paginates all retained scheduler relations without losing the active year or duplicating choices', async () => {
  let after: string | null = null,
    total = 0;
  const ids = new Set<string>();
  do {
    const page: Awaited<ReturnType<typeof choices>> = await choices(admin.context, {
      part: 'records',
      ...(after ? { after } : {}),
    });
    total = page.total;
    expect(page.records.length).toBeLessThanOrEqual(100);
    for (const row of page.records) {
      expect(ids.has(row.id)).toBe(false);
      ids.add(row.id);
    }
    after = page.nextCursor;
    if (ids.size > 10000) throw Error('Unexpected synthetic catalog scale');
  } while (after);
  expect(ids.size).toBe(total);
  expect(ids.has(f.yearId)).toBe(true);
  expect(ids.has(f.teacherId)).toBe(true);
  expect(
    (await choices(admin.context, { part: 'records', kind: 'AcademicYear' })).records.some(
      (r) => r.id === f.yearId,
    ),
  ).toBe(true);
  expect(
    (await choices(admin.context, { part: 'records', search: '[not-a-regex' })).records,
  ).toEqual([]);
});
