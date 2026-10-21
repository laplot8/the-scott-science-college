import mongoose from 'mongoose';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { state, uri, local } from './local.mjs';
const { MongoClient } = mongoose.mongo,
  source = 'scott_erp_test_identity';
let client;
try {
  client = await new MongoClient(uri(state(), source, 'migrator')).connect();
  const db = client.db(source),
    checks = [];
  const required = {
    attendanceSessions: ['schoolId', 'occurrenceId'],
    studentAttendance: ['schoolId', 'sessionId', 'studentId'],
    assessmentMarks: ['schoolId', 'assessmentId', 'revision', 'studentId'],
    scheduleOccurrences: ['schoolId', 'versionId', 'slotId'],
    feeReceipts: ['schoolId', 'paymentId'],
    feeAllocations: ['schoolId', 'eventId', 'chargeId'],
    payrollLines: ['schoolId', 'personId', 'periodId'],
    payrollBonusClaims: ['schoolId', 'bonusId'],
    aiActionReceipts: ['schoolId', 'proposalId'],
    erpNotifications: ['schoolId', 'recipientId', 'sourceEventId'],
    reportDownloadGrants: ['hash'],
  };
  for (const [collection, keys] of Object.entries(required)) {
    const indexes = await db.collection(collection).indexes(),
      found = indexes.find(
        (i) => i.unique && JSON.stringify(Object.keys(i.key)) === JSON.stringify(keys),
      );
    if (!found) throw Error('REQUIRED_UNIQUE_INDEX_MISSING');
    checks.push({ collection, keys, unique: true });
  }
  const ledgers = [];
  for (const collection of ['feeEntries', 'payrollLedger']) {
    const rows = await db
      .collection(collection)
      .find({ schoolId: 'scott-local-demo' })
      .limit(10001)
      .toArray();
    if (rows.length > 10000) throw Error('NARROW_LEDGER_AUDIT');
    for (const row of rows)
      if (
        !Array.isArray(row.legs) ||
        row.legs.length < 2 ||
        row.legs.some((l) => !/^\-?(0|[1-9]\d{0,14})$/.test(l.delta)) ||
        row.legs.reduce((sum, l) => sum + BigInt(l.delta), 0n) !== 0n
      )
        throw Error('UNBALANCED_RETAINED_JOURNAL');
    ledgers.push({ collection, checked: rows.length, unbalanced: 0 });
  }
  const result = { source, uniqueChecks: checks, ledgers, at: new Date().toISOString() };
  const folder = resolve(local, 'phase15-evidence');
  await mkdir(folder, { recursive: true });
  await writeFile(resolve(folder, 'integrity.json'), JSON.stringify(result, null, 2), {
    mode: 0o600,
  });
  console.log(JSON.stringify({ uniqueIndexes: checks.length, ledgers }));
} catch (error) {
  console.error(
    JSON.stringify({
      event: 'ERP_INTEGRITY_AUDIT_FAILED',
      code: /^[A-Z_]+$/.test(error.message) ? error.message : 'LOCAL_DB_UNAVAILABLE',
      mongoCode: typeof error.code === 'number' ? error.code : undefined,
    }),
  );
  process.exitCode = 1;
} finally {
  await client?.close();
}
