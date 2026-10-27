import { afterAll, beforeAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { GET, POST, PATCH } from '@/app/api/registry/[...segments]/route';
import { connection, database, previewTransaction } from '@/server/db';
import { csrf, login } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import {
  createRecord,
  updateRecord,
  getRecord,
  listRecords,
  enroll,
  roster,
  transitionEnrollment,
  retireAllocation,
  allocate,
  saveGuardian,
  guardians,
  updateGuardian,
  revisions,
} from '@/server/registry/service';
import { previewStudents } from '@/server/registry/preview';
import type { RegistryRecord, Enrollment, Guardian } from '@/server/registry/schema';
import { signedIdentity, guardTestDatabase } from '../fixtures';
import { academicFixture } from '../registry-fixtures';
type Signed = Awaited<ReturnType<typeof signedIdentity>>;
let principal: Signed,
  clerk: Signed,
  student: Signed,
  teacher: Signed,
  f: Awaited<ReturnType<typeof academicFixture>>;
beforeAll(async () => {
  await guardTestDatabase();
  principal = await signedIdentity('Principal');
  clerk = await signedIdentity('Clerk');
  student = await signedIdentity('Student');
  teacher = await signedIdentity('Teacher');
  const b = await signedIdentity('Student');
  f = await academicFixture(principal.context, { a: student.id, b: b.id, teacher: teacher.id });
});
afterAll(async () => {
  await (await connection()).close();
});
async function api(
  path: string,
  method: string,
  signed: Signed,
  input?: unknown,
  headers: Record<string, string> = {},
) {
  const req = new NextRequest(`https://127.0.0.2:3443/api/registry/${path}`, {
    method,
    headers: {
      cookie: `${cookieName()}=${signed.token}`,
      origin: 'https://127.0.0.2:3443',
      'content-type': 'application/json',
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
it('historical roster is stable on both sides of the transfer boundary', async () => {
  expect(
    (await roster(teacher.context, f.sectionA, f.subjectId, '2026-06-30')).rows.map((r) => r.id),
  ).toEqual([f.studentA]);
  expect((await roster(teacher.context, f.sectionA, f.subjectId, '2026-07-01')).rows).toHaveLength(
    0,
  );
  expect(
    new Set(
      (await roster(clerk.context, f.sectionB, f.subjectId, '2026-07-01')).rows.map((r) => r.id),
    ),
  ).toEqual(new Set([f.studentA, f.studentB]));
  const db = await database();
  expect(
    (await db.collection<Enrollment>('enrollments').findOne({ _id: f.enrollmentId }))?.state,
  ).toBe('Transferred');
  expect(await revisions(principal.context, f.enrollmentId)).toHaveLength(2);
});
it('students see only own profiles and never guardian contacts or class rosters', async () => {
  const own = await getRecord(student.context, f.studentA);
  expect(own.id).toBe(f.studentA);
  expect(own).not.toHaveProperty('userId');
  await expect(getRecord(student.context, f.studentB)).rejects.toMatchObject({ status: 403 });
  await expect(guardians(student.context, f.studentA)).rejects.toMatchObject({ status: 403 });
  await expect(
    roster(student.context, f.sectionA, f.subjectId, '2026-06-30'),
  ).rejects.toMatchObject({ status: 403 });
  expect((await listRecords(student.context, { kind: 'Student' })).total).toBe(1);
});
it('teacher minimal roster cannot cross section or subject; direct writes denied', async () => {
  await expect(
    roster(teacher.context, f.sectionB, f.subjectId, '2026-06-30'),
  ).rejects.toMatchObject({ status: 403 });
  await expect(roster(teacher.context, f.sectionA, f.subjectB, '2026-06-30')).rejects.toMatchObject(
    { status: 403 },
  );
  const result = await api('records', 'POST', teacher, {
    data: {
      kind: 'Subject',
      code: 'DEMO-HACK',
      name: 'Synthetic Forgery',
      source: 'SyntheticLocal',
    },
    reason: 'Forbidden mutation',
  });
  expect(result.status).toBe(403);
});
it('unique institutional IDs survive concurrent creates and idempotent retry', async () => {
  const data = {
      kind: 'Student',
      code: `DEMO-${randomUUID().slice(0, 8)}`,
      name: 'Synthetic Same Name',
      source: 'SyntheticLocal',
    },
    payload = { data, reason: 'Concurrent synthetic identifier' };
  const results = await Promise.allSettled([
    createRecord(clerk.context, payload, randomUUID()),
    createRecord(clerk.context, payload, randomUUID()),
  ]);
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  const key = randomUUID(),
    input = {
      data: { ...data, code: `DEMO-${randomUUID().slice(0, 8)}` },
      reason: 'Idempotent synthetic create',
    };
  expect(await createRecord(clerk.context, input, key)).toEqual(
    await createRecord(clerk.context, input, key),
  );
  await expect(
    createRecord(clerk.context, { ...input, reason: 'Changed operation body' }, key),
  ).rejects.toMatchObject({ code: 'IDEMPOTENCY_CONFLICT' });
});
it('invalid references, overlapping enrollments and cross-year transfers fail without partial writes', async () => {
  await expect(
    enroll(
      clerk.context,
      {
        studentId: f.studentA,
        sectionId: f.sectionA,
        start: '2026-06-01',
        end: '2026-08-01',
        reason: 'Overlap attempt',
      },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  await expect(
    enroll(
      clerk.context,
      {
        studentId: f.studentA,
        sectionId: randomUUID(),
        start: '2026-01-01',
        end: '2027-01-01',
        reason: 'Invalid section',
      },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ code: 'INVALID_REFERENCE' });
  const db = await database(),
    current = await db
      .collection<Enrollment>('enrollments')
      .findOne({ studentId: f.studentA, state: 'Active' });
  if (!current) throw Error('Fixture missing');
  const before = await db.collection('enrollments').countDocuments({ studentId: f.studentA });
  await expect(
    transitionEnrollment(
      clerk.context,
      current._id,
      {
        expectedVersion: 1,
        state: 'Transferred',
        date: '2026-08-01',
        sectionId: randomUUID(),
        reason: 'Invalid transfer destination',
      },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  expect(await db.collection('enrollments').countDocuments({ studentId: f.studentA })).toBe(before);
  expect((await db.collection<Enrollment>('enrollments').findOne({ _id: current._id }))?.end).toBe(
    '2027-01-01',
  );
});
it('versioned profile corrections preserve provenance and immutable references', async () => {
  const db = await database(),
    old = await db.collection<RegistryRecord>('registryRecords').findOne({ _id: f.studentB });
  if (!old) throw Error('Fixture missing');
  const data = { ...old.data, name: 'Synthetic Corrected Example' };
  const payload = {
    data,
    active: true,
    expectedVersion: 1,
    reason: 'Correct synthetic display name',
  };
  const results = await Promise.allSettled([
    updateRecord(clerk.context, old._id, payload, randomUUID()),
    updateRecord(clerk.context, old._id, payload, randomUUID()),
  ]);
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  expect((await revisions(clerk.context, old._id))[0]).toMatchObject({
    before: { data: { name: 'Synthetic Alex Example' } },
    after: { data: { name: 'Synthetic Corrected Example', source: 'SyntheticLocal' } },
  });
  await expect(
    updateRecord(
      clerk.context,
      old._id,
      { ...payload, data: { ...data, code: 'DEMO-REPLACE' }, expectedVersion: 2 },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  await expect(
    updateRecord(
      clerk.context,
      old._id,
      { ...payload, expectedVersion: 2, active: false },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
});
it('guardian contact is encrypted, consent separately corrected, and excluded from general audit', async () => {
  const payload = {
      studentId: f.studentA,
      name: 'Synthetic Guardian Example',
      contact: 'guardian@synthetic.test',
      consentStatus: 'Pending',
      consentScopes: ['Emergency'],
      reason: 'Synthetic consent pending',
    },
    created = await saveGuardian(clerk.context, payload, randomUUID());
  const db = await database(),
    stored = await db.collection<Guardian>('guardianContacts').findOne({ _id: created.id });
  expect(JSON.stringify(stored)).not.toContain('guardian@synthetic.test');
  expect((await guardians(clerk.context, f.studentA))[0]).toMatchObject({
    contact: 'guardian@synthetic.test',
    consentStatus: 'Pending',
  });
  await updateGuardian(
    clerk.context,
    created.id,
    {
      ...payload,
      consentStatus: 'Withdrawn',
      consentScopes: [],
      expectedVersion: 1,
      reason: 'Synthetic consent withdrawn',
    },
    randomUUID(),
  );
  expect((await guardians(clerk.context, f.studentA))[0].consentStatus).toBe('Withdrawn');
  expect(
    JSON.stringify(await db.collection('auditEvents').find({ resourceId: created.id }).toArray()),
  ).not.toContain('guardian@synthetic.test');
});
it('CSV preview detects exact duplicates, rejects malformed rows and never writes', async () => {
  const db = await database(),
    before = await db.collection('registryRecords').countDocuments({}),
    row = await db.collection<RegistryRecord>('registryRecords').findOne({ _id: f.studentA });
  const result = await previewStudents(clerk.context, {
    csv: `code,name\n${row!.data.code},Synthetic Existing\nDEMO-NEW-${f.prefix},"Synthetic Alex, Example"\nDEMO-NEW-${f.prefix},Synthetic Repeated\nREAL-1,Actual Person\n`,
  });
  expect(result).toMatchObject({ accepted: 1, rejected: 3, created: 0, previewOnly: true });
  expect(await db.collection('registryRecords').countDocuments({})).toBe(before);
  await expect(previewStudents(student.context, { csv: 'code,name' })).rejects.toMatchObject({
    status: 403,
  });
});
it('allocation eligibility, overlaps and live revocation are enforced', async () => {
  await expect(
    allocate(
      clerk.context,
      {
        teacherId: f.teacherId,
        offeringId: f.offeringA,
        start: '2026-06-01',
        end: '2026-09-01',
        reason: 'Overlapping assignment',
      },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  await retireAllocation(
    clerk.context,
    f.allocationId,
    { expectedVersion: 1, reason: 'Synthetic allocation revoked' },
    randomUUID(),
  );
  await expect(
    roster(teacher.context, f.sectionA, f.subjectId, '2026-06-30'),
  ).rejects.toMatchObject({ status: 401 });
  const fresh = await login(teacher.email, teacher.password, randomUUID());
  await expect(roster(fresh.context, f.sectionA, f.subjectId, '2026-06-30')).rejects.toMatchObject({
    status: 403,
  });
});
it('API rejects unsafe filters, CSRF, malformed IDs and deep-link impersonation', async () => {
  expect((await api('records?kind=Student&page=-1', 'GET', clerk)).status).toBe(400);
  expect((await api(`records/${f.studentB}`, 'GET', student)).status).toBe(403);
  expect((await api('records/not-an-id', 'GET', student)).status).toBe(400);
  expect((await api('records', 'POST', clerk, {}, { 'x-csrf-token': 'forged' })).status).toBe(403);
  expect(
    (await api('records', 'POST', clerk, {}, { origin: 'https://external.invalid' })).status,
  ).toBe(403);
});
it('term/year transitions and dependent archival cannot corrupt the registry', async () => {
  const db = await database();
  const before = await db.collection('registryRecords').countDocuments({});
  // A fresh Draft year gives this negative case its own guaranteed prerequisites.
  // The preview transaction rolls every synthetic record back, retaining shared history.
  await previewTransaction(async () => {
    const year = await createRecord(
      principal.context,
      {
        data: {
          kind: 'AcademicYear',
          code: `DEMO-TERM-YEAR-${f.prefix}`,
          name: 'Synthetic term boundary year',
          source: 'SyntheticLocal',
          start: '2026-01-01',
          end: '2027-01-01',
          state: 'Draft',
        },
        reason: 'Synthetic isolated term prerequisites',
      },
      randomUUID(),
    );
    const base = {
      kind: 'Term',
      code: `DEMO-T-${f.prefix}`,
      name: 'Synthetic Test Term',
      source: 'SyntheticLocal',
      yearId: year.id,
      start: '2026-01-01',
      end: '2026-06-01',
    };
    await expect(
      createRecord(clerk.context, { data: base, reason: 'Create synthetic term' }, randomUUID()),
    ).resolves.toMatchObject({ version: 1 });
    await expect(
      createRecord(
        clerk.context,
        {
          data: {
            ...base,
            code: `DEMO-ADJACENT-${f.prefix}`,
            start: base.end,
            end: '2027-01-01',
          },
          reason: 'Adjacent synthetic term is non-overlapping',
        },
        randomUUID(),
      ),
    ).resolves.toMatchObject({ version: 1 });
    await expect(
      createRecord(
        clerk.context,
        {
          data: {
            ...base,
            code: `DEMO-T2-${f.prefix}`,
            start: '2026-05-01',
          },
          reason: 'Overlap synthetic term',
        },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ status: 409 });
  });
  expect(await db.collection('registryRecords').countDocuments({})).toBe(before);
  const program = await (
    await database()
  )
    .collection<RegistryRecord>('registryRecords')
    .findOne({ _id: f.programId });
  await expect(
    updateRecord(
      clerk.context,
      f.programId,
      {
        data: program!.data,
        expectedVersion: 1,
        active: false,
        reason: 'Archive referenced program',
      },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
});
it('concurrent enrollments into different sections have exactly one winner', async () => {
  const s = await createRecord(
    clerk.context,
    {
      data: {
        kind: 'Student',
        code: `DEMO-RACE-${randomUUID().slice(0, 8)}`,
        name: 'Synthetic Enrollment Race',
        source: 'SyntheticLocal',
      },
      reason: 'Synthetic enrollment race fixture',
    },
    randomUUID(),
  );
  const base = {
    studentId: s.id,
    start: '2026-01-01',
    end: '2027-01-01',
    reason: 'Concurrent section selection',
  };
  const outcomes = await Promise.allSettled([
    enroll(clerk.context, { ...base, sectionId: f.sectionA }, randomUUID()),
    enroll(clerk.context, { ...base, sectionId: f.sectionB }, randomUUID()),
  ]);
  expect(outcomes.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  expect(
    await (await database()).collection('enrollments').countDocuments({ studentId: s.id }),
  ).toBe(1);
});
it('unverified teacher eligibility and closed-year membership are rejected', async () => {
  const db = await database(),
    teacherRecord = await db
      .collection<RegistryRecord>('registryRecords')
      .findOne({ _id: f.teacherId });
  if (!teacherRecord || teacherRecord.data.kind !== 'Teacher') throw Error('Fixture missing');
  // Malformed/stale upstream state is a negative fixture in this exact isolated test DB.
  await db
    .collection<RegistryRecord>('registryRecords')
    .updateOne({ _id: f.teacherId }, { $set: { 'data.eligibilityVerified': false } });
  await expect(
    allocate(
      clerk.context,
      {
        teacherId: f.teacherId,
        offeringId: f.offeringB,
        start: '2026-01-01',
        end: '2027-01-01',
        reason: 'Unverified qualification attempt',
      },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  await db
    .collection<RegistryRecord>('registryRecords')
    .replaceOne({ _id: f.teacherId }, teacherRecord);
  const year = await db.collection<RegistryRecord>('registryRecords').findOne({ _id: f.yearId });
  if (!year) throw Error('Fixture missing');
  await db
    .collection<RegistryRecord>('registryRecords')
    .updateOne({ _id: f.yearId }, { $set: { 'data.state': 'Closed' } });
  try {
    await expect(
      enroll(
        clerk.context,
        {
          studentId: f.studentA,
          sectionId: f.sectionA,
          start: '2026-08-01',
          end: '2026-09-01',
          reason: 'Closed year attempt',
        },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ status: 409 });
  } finally {
    await db.collection<RegistryRecord>('registryRecords').replaceOne({ _id: f.yearId }, year);
  }
});
