import mongoose from 'mongoose';
import { state, uri, migrate, assertTarget } from './local.mjs';
import { identityMigration } from './identity-schema.mjs';
import { registryMigration } from './registry-schema.mjs';
import { schedulingMigration } from './scheduling-schema.mjs';
import { attendanceMigration } from './attendance-schema.mjs';
import { learningMigration } from './learning-schema.mjs';
import { assessmentMigration } from './assessment-schema.mjs';
import { communicationMigration } from './communications-schema.mjs';
import { feeMigration } from './fees-schema.mjs';
import { payrollMigration } from './payroll-schema.mjs';
import { aiMigration } from './ai-schema.mjs';
import { actionMigration } from './ai-actions-schema.mjs';
import { reportMigration } from './reports-schema.mjs';
import { financeAccessMigration } from './finance-access-schema.mjs';
const name = process.env.ERP_DATABASE_NAME ?? 'scott_erp_demo';
assertTarget(name, name === 'scott_erp_demo' ? 'DEMO' : 'LOCAL_TEST');
const client = await new mongoose.mongo.MongoClient(uri(state(), name, 'migrator')).connect();
try {
  await migrate(client.db(name));
  await identityMigration(client.db(name));
  await registryMigration(client.db(name));
  await schedulingMigration(client.db(name));
  await attendanceMigration(client.db(name));
  await learningMigration(client.db(name));
  await assessmentMigration(client.db(name));
  await communicationMigration(client.db(name));
  await feeMigration(client.db(name));
  await payrollMigration(client.db(name));
  await aiMigration(client.db(name));
  await actionMigration(client.db(name));
  await reportMigration(client.db(name));
  await financeAccessMigration(client.db(name));
  console.log('ERP additive platform migration complete.');
} finally {
  await client.close();
}
