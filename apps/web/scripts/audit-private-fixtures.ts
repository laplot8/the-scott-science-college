import './environment';
import mongoose from 'mongoose';
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { connectDb } from '../src/lib/db/connection';
import { env } from '../src/lib/env';
const config = env();
if (!/^mongodb:\/\/127\.0\.0\.1:27018\//.test(config.MONGODB_URI))
  throw new Error('This audit is restricted to the known local development service.');
const primary = await connectDb();
try {
  const database = primary.connection.db!;
  const ordinary = {
    approvedProfiles: await database
      .collection('facultyprofiles')
      .countDocuments({ state: 'published', needsVerification: false }),
    privateLegacyProfiles: await database
      .collection('facultyprofiles')
      .countDocuments({ state: 'draft', needsVerification: true }),
    vacancies: await database.collection('vacancies').countDocuments(),
    jobApplications: await database.collection('jobapplications').countDocuments(),
    admissionApplications: await database.collection('admissionapplications').countDocuments(),
    version2Tickets: await database
      .collection('supporttickets')
      .countDocuments({ contractVersion: 2 }),
    approvedIntakePolicy: await database.collection('sitesettings').countDocuments({
      key: 'admissions',
      needsVerification: false,
      'value.applicationPolicy.enabled': true,
    }),
  };
  let fixtureDatabases = 0,
    disabledAccounts = 0,
    closedVacancies = 0,
    expiredSessions = 0;
  const names = await database.admin().listDatabases({ nameOnly: true });
  for (const { name } of names.databases) {
    if (
      !/^scott_(?:private_e2e_[a-z0-9_]+|private_production_[0-9]+|support_test_[0-9]+|job_test_[0-9]+)$/.test(
        name,
      )
    )
      continue;
    const connection = await mongoose
      .createConnection(`mongodb://127.0.0.1:27018/${name}`)
      .asPromise();
    try {
      fixtureDatabases++;
      disabledAccounts += (
        await connection
          .collection('editorialusers')
          .updateMany({ enabled: true }, { $set: { enabled: false } })
      ).modifiedCount;
      closedVacancies += (
        await connection
          .collection('vacancies')
          .updateMany(
            { title: /^Synthetic/, recruitmentStatus: 'open' },
            { $set: { recruitmentStatus: 'closed' } },
          )
      ).modifiedCount;
      expiredSessions += (
        await connection
          .collection('supportsessions')
          .updateMany(
            { expiresAt: { $gt: new Date() } },
            { $set: { expiresAt: new Date(Date.now() - 1000) } },
          )
      ).modifiedCount;
    } finally {
      await connection.close();
    }
  }
  const output = resolve('../../docs/evidence/phase-17-18');
  await mkdir(output, { recursive: true });
  const result = {
    checkedAt: new Date().toISOString(),
    ordinary,
    fixtureDatabasesRetained: fixtureDatabases,
    additionalFixtureAccountsDisabled: disabledAccounts,
    additionalSyntheticVacanciesClosed: closedVacancies,
    additionalFixtureSessionsExpired: expiredSessions,
    dataDeleted: false,
  };
  await writeFile(resolve(output, 'data-audit.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result));
} finally {
  await primary.disconnect();
}
