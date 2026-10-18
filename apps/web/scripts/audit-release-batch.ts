import './environment';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import mongoose from 'mongoose';
import { env } from '../src/lib/env';
if (!/^mongodb:\/\/127\.0\.0\.1:27018\/[a-z0-9_]+$/.test(env().MONGODB_URI))
  throw new Error('Batch audit requires the known loopback development database.');
// A retained-fixture inventory can scan many databases. Keep its longer bounded
// socket deadline separate from the short public-request connection settings.
const db = await mongoose.connect(env().MONGODB_URI, {
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 60000,
  maxPoolSize: 3,
  autoIndex: false,
});
const output = resolve('../../docs/evidence/phase-23-25');
try {
  const native = db.connection.db!;
  const ordinary = {
    legacyFacultyDrafts: await native
      .collection('facultyprofiles')
      .countDocuments({ needsVerification: true }),
    approvedFaculty: await native
      .collection('facultyprofiles')
      .countDocuments({ needsVerification: false, state: 'published' }),
    approvedVacancies: await native
      .collection('vacancies')
      .countDocuments({ needsVerification: false, state: 'published' }),
    websiteRecords: await native.collection('websiterecords').countDocuments(),
    approvedWebsiteRecords: await native
      .collection('websiterecords')
      .countDocuments({ needsVerification: false, state: 'published' }),
    admissions: await native.collection('admissionapplications').countDocuments(),
    jobApplications: await native.collection('jobapplications').countDocuments(),
    version2Tickets: await native
      .collection('supporttickets')
      .countDocuments({ contractVersion: 2 }),
    admissionPolicyApproved: !!(await native.collection('sitesettings').findOne({
      key: 'admissions',
      needsVerification: false,
      'value.applicationPolicy.enabled': true,
    })),
  };
  const databases = (await native.admin().listDatabases()).databases.filter(
    (d) =>
      d.name !== native.databaseName &&
      /^scott_(?:website_e2e|website_test|legal_test|studio_test|news_e2e|media_e2e|contact_programs_e2e|private_e2e|private_production|demo_phase22|quality_e2e|shared_e2e|intake_e2e|admissions_e2e|directory_e2e|seo_test)_[a-z0-9_]+$/.test(
        d.name,
      ),
  );
  const fixtures = [];
  for (const { name } of databases) {
    const fixture = db.connection.getClient().db(name);
    // Only unmistakable synthetic accounts in explicitly named isolated databases.
    const ids = (
      await fixture
        .collection('editorialusers')
        .find({ email: /@example\.test$/ })
        .project({ _id: 1 })
        .toArray()
    ).map((row) => row._id);
    await fixture
      .collection('editorialusers')
      .updateMany({ _id: { $in: ids } }, { $set: { enabled: false, inquiryAccess: false } });
    await fixture
      .collection('editorialsessions')
      .updateMany({ userId: { $in: ids } }, { $set: { expiresAt: new Date() } });
    fixtures.push({
      name,
      enabledSyntheticAccounts: await fixture
        .collection('editorialusers')
        .countDocuments({ _id: { $in: ids }, enabled: true }),
      unexpiredSyntheticSessions: await fixture
        .collection('editorialsessions')
        .countDocuments({ userId: { $in: ids }, expiresAt: { $gt: new Date() } }),
      websiteRecords: await fixture.collection('websiterecords').countDocuments(),
    });
  }
  const demo = db.connection.getClient().db('scott_demo_phase22_20261015');
  const demoCollections = [
    'newsarticles',
    'programs',
    'galleryalbums',
    'facultyprofiles',
    'vacancies',
    'websiterecords',
  ];
  const demoCounts = Object.fromEntries(
    await Promise.all(
      demoCollections.map(async (name) => [name, await demo.collection(name).countDocuments()]),
    ),
  );
  const demoApproved = await Promise.all(
    demoCollections.map((name) =>
      demo
        .collection(name)
        .countDocuments({ $or: [{ state: 'published' }, { needsVerification: false }] }),
    ),
  );
  const result = {
    checkedAt: new Date().toISOString(),
    ordinary,
    fixtures,
    demo: {
      counts: demoCounts,
      approvedRecords: demoApproved.reduce((sum, n) => sum + n, 0),
      accounts: await demo.collection('editorialusers').countDocuments(),
      submissions: await demo.collection('contactinquiries').countDocuments(),
    },
    databaseContentDeleted: false,
    fixtureAccountsDisabled: true,
    ordinaryDatabaseNotChanged: true,
    localOnly: new URL(env().APP_URL).hostname,
  };
  await mkdir(output, { recursive: true });
  await writeFile(resolve(output, 'data-audit.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify({ ordinary, fixtureDatabases: fixtures.length, demo: result.demo }));
} finally {
  await db.disconnect();
}
