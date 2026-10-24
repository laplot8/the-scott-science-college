// CLI-only, additive synthetic demonstration. Never imports or resets real records.
import dotenv from 'dotenv';
import { createHash, randomUUID } from 'node:crypto';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { z } from 'zod';
dotenv.config({ path: '.env.local', quiet: true });
const { config } = await import('../src/server/config');
const { database, transaction, connection, readiness } = await import('../src/server/db');
const { SCHOOL, roleNames } = await import('../src/server/identity/types');
type User = import('../src/server/identity/types').User;
type RoleAssignment = import('../src/server/identity/types').RoleAssignment;
type RoleDefinition = import('../src/server/identity/types').RoleDefinition;
type Context = import('../src/server/identity/types').Context;
type RegistryInput = import('../src/server/registry/schema').RegistryInput;
type RegistryRecord = import('../src/server/registry/schema').RegistryRecord;
type SettingInput = import('../src/server/scheduling/schema').SettingInput;
type Setting = import('../src/server/scheduling/schema').Setting;
type Timetable = import('../src/server/scheduling/schema').Timetable;
type Occurrence = import('../src/server/scheduling/schema').Occurrence;
const { digest, encrypt, hashPassword, verifyPassword, opaqueToken, newMfaSecret, totp } =
  await import('../src/server/identity/crypto');
const { login, verifyMfa, logout } = await import('../src/server/identity/auth');
const { audit } = await import('../src/server/platform');
const { createRecord, updateRecord, enroll, allocate } =
  await import('../src/server/registry/service');
const { saveSetting, bindAssignment, createDraft, publishDraft } =
  await import('../src/server/scheduling/service');
const { previewAttendance, confirmAttendance } = await import('../src/server/attendance/service');
const { createItem, transitionItem } = await import('../src/server/learning/service');
const { createAssessment, saveMarks, submitAssessment, reviewAssessment } =
  await import('../src/server/assessments/service');
const { proposePlan } = await import('../src/server/fees/service');
const packetSchema = z
  .object({
    version: z.literal(1),
    syntheticOnly: z.literal(true),
    accounts: z
      .array(
        z
          .object({
            key: z.string(),
            role: z.enum(roleNames),
            id: z.uuid(),
            email: z.string().email().endsWith('@demo.scott.test'),
            password: z.string().min(24),
            mfaSecret: z.string().optional(),
          })
          .strict(),
      )
      .length(8),
  })
  .strict();
const entries = [
  ['principal', 'Principal'],
  ['reviewer', 'Principal'],
  ['clerk', 'Clerk'],
  ['student-a', 'Student'],
  ['student-b', 'Student'],
  ['teacher-a', 'Teacher'],
  ['teacher-b', 'Teacher'],
  ['staff', 'Staff'],
] as const;
const anchor = '2026-10-25',
  start = '2026-01-01',
  end = '2027-01-01',
  reason = 'Synthetic deterministic demo v1 only; not approved college policy',
  folder = resolve('../../.local/erp'),
  credentialsPath = resolve(folder, 'demo-v1-credentials.json');
function key(label: string) {
  const b = createHash('sha256')
    .update(`scott-synthetic-demo-v1:${label}`)
    .digest()
    .subarray(0, 16);
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = b.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
async function protect(path: string) {
  if (process.platform !== 'win32') return;
  const sid = execFileSync('whoami.exe', ['/user', '/fo', 'csv', '/nh'], {
    encoding: 'utf8',
    windowsHide: true,
  }).match(/S-1-5-[\d-]+/)?.[0];
  if (!sid) throw Error('DEMO_OWNER_ACL_UNAVAILABLE');
  execFileSync('icacls.exe', [path, '/inheritance:r', '/grant:r', `*${sid}:F`, '*S-1-5-18:F'], {
    stdio: 'ignore',
    windowsHide: true,
  });
}
let stage = 'guard',
  connected = false;
const sessions: Context[] = [];
try {
  if (
    config().ERP_MODE !== 'DEMO' ||
    config().ERP_DATABASE_NAME !== 'scott_erp_demo' ||
    process.env.ERP_DEMO_SEED_CONFIRM !== 'synthetic-demo-v1' ||
    !process.argv.includes('--synthetic-demo-only')
  )
    throw Error('EXPLICIT_SYNTHETIC_DEMO_CONFIRMATION_REQUIRED');
  await readiness();
  connected = true;
  const db = await database();
  if (
    await db
      .collection('registryRecords')
      .countDocuments({ schoolId: SCHOOL, 'data.source': { $ne: 'SyntheticLocal' } })
  )
    throw Error('NON_SYNTHETIC_REGISTRY_REFUSED');
  stage = 'private_credentials';
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const exists = await access(credentialsPath).then(
    () => true,
    () => false,
  );
  if (!exists) {
    if (
      await db
        .collection<User>('users')
        .countDocuments({ _id: { $in: entries.map(([n]) => key(`user:${n}`)) } })
    )
      throw Error('DEMO_CREDENTIAL_FILE_MISSING_NO_PASSWORD_RESET');
    await writeFile(
      credentialsPath,
      JSON.stringify(
        {
          version: 1,
          syntheticOnly: true,
          accounts: entries.map(([name, role]) => ({
            key: name,
            role,
            id: key(`user:${name}`),
            email: `demo-v1-${name}@demo.scott.test`,
            password: opaqueToken().slice(0, 32),
            ...(['Principal', 'Clerk'].includes(role) ? { mfaSecret: newMfaSecret() } : {}),
          })),
        },
        null,
        2,
      ),
      { flag: 'wx', mode: 0o600 },
    );
  }
  await protect(credentialsPath);
  const packet = packetSchema.parse(JSON.parse(await readFile(credentialsPath, 'utf8')));
  for (const [name, role] of entries) {
    const a = packet.accounts.find((a) => a.key === name);
    if (
      !a ||
      a.role !== role ||
      a.id !== key(`user:${name}`) ||
      a.email !== `demo-v1-${name}@demo.scott.test` ||
      (['Principal', 'Clerk'].includes(role) && !a.mfaSecret)
    )
      throw Error('DEMO_PACKET_IDENTITY_MISMATCH');
  }
  stage = 'identities';
  for (const a of packet.accounts) {
    const old = await db.collection<User>('users').findOne({ _id: a.id });
    if (old) {
      if (
        old.schoolId !== SCHOOL ||
        old.email !== a.email ||
        !old.enabled ||
        !(await verifyPassword(a.password, old.passwordHash))
      )
        throw Error('DEMO_ACCOUNT_CHANGED_NO_OVERWRITE');
      continue;
    }
    const passwordHash = await hashPassword(a.password);
    await transaction(async (store, tx) => {
      const role = await store
        .collection<RoleDefinition>('roles')
        .findOne({ _id: a.role, enabled: true }, { session: tx });
      if (!role) throw Error('DEMO_ROLE_MIGRATION_REQUIRED');
      await store.collection<User>('users').insertOne(
        {
          _id: a.id,
          schoolId: SCHOOL,
          email: a.email,
          displayName: `Synthetic Demo ${a.key}`,
          passwordHash,
          enabled: true,
          failedLogins: 0,
          credentialVersion: 1,
          authorizationVersion: 1,
          fence: 0,
          createdAt: new Date(),
          ...(a.mfaSecret
            ? { mfaEncrypted: encrypt(a.mfaSecret), mfaCounter: -1, recoveryHashes: [] }
            : {}),
        },
        { session: tx },
      );
      await store.collection<RoleAssignment>('roleAssignments').insertOne(
        {
          _id: key(`role:${a.key}`),
          schoolId: SCHOOL,
          userId: a.id,
          roleId: a.role,
          grants: role.grants,
          enabled: true,
          validFrom: new Date('2026-01-01'),
          validUntil: new Date('2027-01-01'),
        },
        { session: tx },
      );
      await audit(
        store,
        {
          actorId: 'local-synthetic-demo-operator',
          action: 'demo.identity.created',
          resourceId: a.id,
          requestId: key(`audit:${a.key}`),
          outcome: 'allowed',
        },
        tx,
      );
    });
  }
  type Manifest = {
    _id: string;
    payloadHash: string;
    result: { version: number; anchor: string; ids: Record<string, string> };
  };
  const manifestId = digest('demo-v1:completed'),
    oldManifest = await db.collection<Manifest>('idempotencyReceipts').findOne({ _id: manifestId });
  if (oldManifest) {
    if (oldManifest.payloadHash !== digest('demo-v1:2026-10-25'))
      throw Error('DEMO_MANIFEST_VERSION_CHANGED');
    await writeFile(
      resolve(folder, 'demo-v1-manifest.json'),
      JSON.stringify(oldManifest.result, null, 2),
      { mode: 0o600 },
    );
    console.log(
      JSON.stringify({
        status: 'ExistingSyntheticDemoPreserved',
        accounts: 8,
        anchor,
        passwordsOverwritten: 0,
        domainWrites: 0,
      }),
    );
  } else {
    stage = 'canonical_domain_seed';
    async function sign(name: string) {
      const a = packet.accounts.find((a) => a.key === name)!;
      let signed = await login(a.email, a.password, randomUUID());
      if (a.mfaSecret) {
        const current = await db.collection<User>('users').findOne({ _id: a.id }),
          tick = Math.floor(Date.now() / 30000);
        if ((current?.mfaCounter ?? -1) >= tick)
          await new Promise((r) => setTimeout(r, (tick + 1) * 30000 - Date.now() + 100));
        signed = await verifyMfa(signed.context, totp(a.mfaSecret), randomUUID());
      }
      sessions.push(signed.context);
      return signed.context;
    }
    const principal = await sign('principal'),
      reviewer = await sign('reviewer'),
      clerk = await sign('clerk'),
      teacher = await sign('teacher-a');
    const ids: Record<string, string> = {};
    async function record(label: string, data: RegistryInput) {
      stage = `record:${label}`;
      const r = await createRecord(principal, { data, reason }, key(`record:${label}`));
      ids[label] = r.id;
      return r.id;
    }
    const base = (label: string) => ({
      code: `DEMO-V1-${label}`,
      name: `Synthetic Demo ${label}`,
      source: 'SyntheticLocal' as const,
    });
    let year = await db.collection<RegistryRecord>('registryRecords').findOne({
      schoolId: SCHOOL,
      active: true,
      'data.kind': 'AcademicYear',
      'data.state': 'Active',
    });
    if (!year) {
      const yearId = await record('year', {
        ...base('YEAR'),
        kind: 'AcademicYear',
        start,
        end,
        state: 'Draft',
      });
      await updateRecord(
        principal,
        yearId,
        {
          data: { ...base('YEAR'), kind: 'AcademicYear', start, end, state: 'Active' },
          active: true,
          expectedVersion: 1,
          reason,
        },
        key('year:activate'),
      );
      year = await db.collection<RegistryRecord>('registryRecords').findOne({ _id: yearId });
    }
    if (
      !year ||
      year.data.kind !== 'AcademicYear' ||
      year.data.source !== 'SyntheticLocal' ||
      year.data.start > start ||
      year.data.end < end
    )
      throw Error('DEMO_ACTIVE_YEAR_REVIEW_REQUIRED');
    ids.year = year._id;
    await record('term', { ...base('TERM'), kind: 'Term', yearId: ids.year, start, end });
    await record('program', { ...base('PROGRAM'), kind: 'Program' });
    await record('grade', { ...base('GRADE'), kind: 'Grade', programId: ids.program });
    for (const section of ['A', 'B'])
      await record(`section${section}`, {
        ...base(`SECTION-${section}`),
        kind: 'GradeSection',
        yearId: ids.year,
        gradeId: ids.grade,
      });
    await record('english', { ...base('ENGLISH'), kind: 'Subject' });
    await record('math', { ...base('MATH'), kind: 'Subject' });
    await record('offeringA', {
      ...base('OFFER-A'),
      kind: 'ClassSubjectOffering',
      sectionId: ids.sectionA,
      subjectId: ids.english,
      start,
      end,
    });
    await record('offeringB', {
      ...base('OFFER-B'),
      kind: 'ClassSubjectOffering',
      sectionId: ids.sectionB,
      subjectId: ids.math,
      start,
      end,
    });
    for (const section of ['A', 'B'] as const) {
      const lower = section.toLowerCase(),
        subjectId = section === 'A' ? ids.english : ids.math;
      await record(`student${section}`, {
        ...base(`STUDENT-${section}`),
        kind: 'Student',
        userId: packet.accounts.find((a) => a.key === `student-${lower}`)!.id,
      });
      await enroll(
        principal,
        {
          studentId: ids[`student${section}`],
          sectionId: ids[`section${section}`],
          start,
          end,
          reason,
        },
        key(`enroll:${section}`),
      );
      await record(`teacher${section}`, {
        ...base(`TEACHER-${section}`),
        kind: 'Teacher',
        userId: packet.accounts.find((a) => a.key === `teacher-${lower}`)!.id,
        eligibleSubjectIds: [subjectId],
        eligibilityVerified: true,
      });
    }
    await record('staff', {
      ...base('STAFF'),
      kind: 'Staff',
      userId: packet.accounts.find((a) => a.key === 'staff')!.id,
      jobTitle: 'Synthetic laboratory assistant',
    });
    async function setting(label: string, data: SettingInput) {
      stage = `setting:${label}`;
      const r = await saveSetting(principal, { data, reason }, key(`setting:${label}`));
      ids[label] = r.id;
      return r.id;
    }
    for (const section of ['A', 'B']) {
      const eligibility = await setting(`eligibility${section}`, {
        ...base(`ELIG-${section}`),
        kind: 'TeacherEligibility',
        teacherId: ids[`teacher${section}`],
        subjectId: section === 'A' ? ids.english : ids.math,
        start,
        end,
        verified: true,
      });
      const allocation = await allocate(
        principal,
        {
          teacherId: ids[`teacher${section}`],
          offeringId: ids[`offering${section}`],
          start,
          end,
          reason,
        },
        key(`allocation:${section}`),
      );
      ids[`assignment${section}`] = allocation.id;
      await bindAssignment(
        principal,
        { allocationId: allocation.id, eligibilityId: eligibility, expectedVersion: 1, reason },
        key(`assignment:${section}`),
      );
      await setting(`room${section}`, { ...base(`ROOM-${section}`), kind: 'Room' });
    }
    const existingPeriod = await db.collection<Setting>('scheduleSettings').findOne({
      schoolId: SCHOOL,
      active: true,
      'data.kind': 'Period',
      'data.yearId': ids.year,
      'data.startMinute': 600,
      'data.endMinute': 660,
    });
    ids.period =
      existingPeriod?._id ??
      (await setting('period', {
        ...base('PERIOD'),
        kind: 'Period',
        yearId: ids.year,
        startMinute: 600,
        endMinute: 660,
      }));
    const calendar = await db.collection<Setting>('scheduleSettings').findOne({
      schoolId: SCHOOL,
      active: true,
      'data.kind': 'SchoolDayCalendar',
      'data.yearId': ids.year,
      'data.date': anchor,
    });
    if (
      calendar &&
      (calendar.data.kind !== 'SchoolDayCalendar' || calendar.data.status !== 'TeachingDay')
    )
      throw Error('DEMO_CALENDAR_REVIEW_REQUIRED');
    if (!calendar)
      await setting('calendar', {
        ...base('CALENDAR'),
        kind: 'SchoolDayCalendar',
        yearId: ids.year,
        date: anchor,
        status: 'TeachingDay',
      });
    const head = await db.collection<Timetable>('timetableVersions').findOne({
      schoolId: SCHOOL,
      yearId: ids.year,
      state: 'Published',
      start: { $lt: '2026-10-26' },
      end: { $gt: anchor },
    });
    if (head && head.name !== 'Synthetic deterministic local demo v1')
      throw Error('DEMO_WOULD_REPLACE_UNRELATED_TIMETABLE');
    stage = 'timetable';
    const draft = await createDraft(
      principal,
      {
        yearId: ids.year,
        name: 'Synthetic deterministic local demo v1',
        start: anchor,
        end: '2026-10-26',
        slots: ['A', 'B'].map((section) => ({
          slotId: key(`slot:${section}`),
          assignmentId: ids[`assignment${section}`],
          date: anchor,
          periodId: ids.period,
          roomId: ids[`room${section}`],
        })),
        reason,
      },
      key('timetable:draft'),
    );
    ids.timetable = draft.id;
    await publishDraft(
      principal,
      draft.id,
      { expectedVersion: 1, reason },
      key('timetable:publish'),
    );
    const occurrence = await db
      .collection<Occurrence>('scheduleOccurrences')
      .findOne({ schoolId: SCHOOL, versionId: draft.id, slotId: key('slot:A') });
    if (!occurrence) throw Error('DEMO_OCCURRENCE_MISSING');
    ids.occurrenceA = occurrence._id;
    stage = 'attendance';
    const preview = await previewAttendance(
      teacher,
      { occurrenceId: occurrence._id, absentCodes: [], reason },
      key('attendance:preview'),
    );
    await confirmAttendance(
      teacher,
      { previewId: preview.id, expectedVersion: 1, confirm: true, reason },
      key('attendance:confirm'),
    );
    stage = 'diary';
    const diary = await createItem(
      teacher,
      {
        occurrenceId: occurrence._id,
        kind: 'Diary',
        title: 'Synthetic Demo English diary',
        body: 'Synthetic reading exercise for the local demonstration only.',
        publishAt: `${anchor}T03:00:00Z`,
        reason,
      },
      key('diary:draft'),
    );
    ids.diary = diary.id;
    await transitionItem(
      teacher,
      diary.id,
      { version: 1, transition: 'Publish', reason },
      key('diary:publish'),
    );
    stage = 'assessment';
    const assessment = await createAssessment(
      teacher,
      {
        assignmentId: ids.assignmentA,
        termId: ids.term,
        date: anchor,
        kind: 'Test',
        title: 'Synthetic Demo recorded zero',
        maximum: '100',
        reason,
      },
      key('assessment:create'),
    );
    ids.assessment = assessment.id;
    await saveMarks(
      teacher,
      assessment.id,
      {
        version: 1,
        marks: [
          {
            studentId: ids.studentA,
            status: 'Scored',
            score: '0',
            remark: 'Synthetic recorded zero; not absent or missing.',
          },
        ],
        reason,
      },
      key('assessment:marks'),
    );
    await submitAssessment(
      teacher,
      assessment.id,
      { version: 2, reason },
      key('assessment:submit'),
    );
    await reviewAssessment(
      reviewer,
      assessment.id,
      { version: 3, decision: 'Publish', reason },
      key('assessment:publish'),
    );
    stage = 'fee_proposal';
    const plan = await proposePlan(
      clerk,
      {
        code: base('FEE').code,
        name: base('FEE').name,
        start,
        end,
        components: [{ label: 'Synthetic Demo tuition', amount: '100000' }],
        syntheticOnly: true,
        paymentsAuthorized: true,
        reason,
      },
      key('fee:proposal'),
    );
    ids.feeProposal = plan.id; // deliberately pending; demonstration requires a different human reviewer.
    // Reports are requested by the interactive demo's current authenticated session.
    // A queued owner-bound job must not outlive these temporary seed sessions.
    const result = { version: 1, anchor, ids };
    await transaction(async (store, tx) => {
      await store
        .collection<Manifest>('idempotencyReceipts')
        .insertOne(
          { _id: manifestId, payloadHash: digest('demo-v1:2026-10-25'), result },
          { session: tx },
        );
      await audit(
        store,
        {
          actorId: 'local-synthetic-demo-operator',
          action: 'demo.seed.completed',
          resourceId: ids.timetable,
          requestId: key('seed:complete'),
          outcome: 'allowed',
        },
        tx,
      );
    });
    await writeFile(resolve(folder, 'demo-v1-manifest.json'), JSON.stringify(result, null, 2), {
      mode: 0o600,
    });
    console.log(
      JSON.stringify({
        status: 'SyntheticDemoCreated',
        accounts: 8,
        anchor,
        privateCredentials: '.local/erp/demo-v1-credentials.json',
        finance: 'PendingIndependentHumanReview',
        passwordsOverwritten: 0,
      }),
    );
  }
} catch (e) {
  console.error(
    JSON.stringify({
      event: 'ERP_DEMO_SEED_FAILED',
      stage,
      code:
        e instanceof Error && /^[A-Z_]+$/.test(e.message)
          ? e.message
          : 'SYNTHETIC_SEED_VALIDATION_OR_SERVICE_FAILURE',
    }),
  );
  process.exitCode = 1;
} finally {
  for (const context of sessions) await logout(context, randomUUID()).catch(() => {});
  if (connected) await (await connection()).close().catch(() => {});
}
