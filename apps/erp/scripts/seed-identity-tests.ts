import dotenv from 'dotenv';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
dotenv.config({ path: '.env.e2e.local', quiet: true, override: true });
const { config } = await import('../src/server/config');
const { database, connection } = await import('../src/server/db');
const { makeIdentity, protectedFile, scopeFor } = await import('../tests/fixtures');
try {
  if (config().ERP_MODE !== 'LOCAL_TEST' || config().ERP_DATABASE_NAME !== 'scott_erp_test_e2e')
    throw new Error('E2E_ONLY');
  const db = await database();
  await db.collection('rateLimits').deleteMany({});
  const a = await makeIdentity('Student'),
    b = await makeIdentity('Student'),
    teacher = await makeIdentity('Teacher'),
    clerk = await makeIdentity('Clerk', { mfa: true }),
    principal = await makeIdentity('Principal'),
    limited = await makeIdentity('Principal', { mfa: true, actions: ['profile.read'] }),
    staff = await makeIdentity('Staff');
  await scopeFor(teacher.id);
  const own = await protectedFile(a.id),
    other = await protectedFile(b.id),
    assigned = await protectedFile(randomUUID(), {
      sectionId: 'section-a',
      subjectId: 'subject-a',
    }),
    wrongSubject = await protectedFile(randomUUID(), {
      sectionId: 'section-a',
      subjectId: 'subject-b',
    }),
    wrongClass = await protectedFile(randomUUID(), {
      sectionId: 'section-b',
      subjectId: 'subject-a',
    });
  const output = resolve('../../.local/erp/e2e-fixtures.json');
  await mkdir(resolve(output, '..'), { recursive: true });
  await writeFile(
    output,
    JSON.stringify({
      a,
      b,
      teacher,
      clerk,
      principal,
      limited,
      staff,
      files: {
        own: own._id,
        other: other._id,
        assigned: assigned._id,
        wrongSubject: wrongSubject._id,
        wrongClass: wrongClass._id,
      },
    }),
    { mode: 0o600 },
  );
  console.log('Isolated synthetic identity E2E fixtures prepared; no credentials printed.');
} finally {
  await (await connection()).close();
}
