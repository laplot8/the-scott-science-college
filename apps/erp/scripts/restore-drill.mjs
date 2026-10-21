// Operator-only local logical backup/restore. Never drops or overwrites a DB/file.
import mongoose from 'mongoose';
import { randomUUID, randomBytes, createHash, createCipheriv, createDecipheriv } from 'node:crypto';
import { mkdir, readFile, writeFile, realpath, lstat } from 'node:fs/promises';
import { resolve, relative, isAbsolute } from 'node:path';
import { execFileSync } from 'node:child_process';
import { gzipSync, gunzipSync } from 'node:zlib';
import { state, local, app } from './local.mjs';
const { MongoClient, BSON } = mongoose.mongo;
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const source = process.argv[2] ?? 'scott_erp_demo';
if (!['scott_erp_demo', 'scott_erp_test_identity'].includes(source)) throw Error('SOURCE_REFUSED');
const run = randomUUID(),
  target = `scott_erp_test_restore_${run.replaceAll('-', '')}`,
  folder = resolve(local, 'restore-drills', run),
  privateRoot = resolve(app, '.local/private-files');
let client,
  stage = 'initialize';
function inside(root, path) {
  const part = relative(root, path);
  if (!part || part.startsWith('..') || isAbsolute(part)) throw Error('PATH_REFUSED');
}
function filePath(key) {
  if (
    !/^(?:[a-f0-9]{48}|learning\/[a-f0-9]{64}|reports\/scott_erp_(?:demo|test_identity)\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.(?:pdf|zip))$/.test(
      key,
    )
  )
    throw Error('OBJECT_REFUSED');
  const path = resolve(privateRoot, ...key.split('/'));
  inside(privateRoot, path);
  return path;
}
try {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  if (process.platform === 'win32') {
    const sid = execFileSync('whoami.exe', ['/user', '/fo', 'csv', '/nh'], {
      encoding: 'utf8',
      windowsHide: true,
    }).match(/S-1-5-[\d-]+/)?.[0];
    if (!sid) throw Error('LOCAL_ACL_UNAVAILABLE');
    execFileSync(
      'icacls.exe',
      [folder, '/inheritance:r', '/grant:r', `*${sid}:(OI)(CI)F`, '*S-1-5-18:(OI)(CI)F'],
      { stdio: 'ignore', windowsHide: true },
    );
  }
  const s = state(),
    url = new URL('mongodb://127.0.0.1:27028/admin?authSource=admin&replicaSet=scottErpLocal');
  url.username = s.admin.username;
  url.password = s.admin.password;
  client = await new MongoClient(url.href, { serverSelectionTimeoutMS: 4000 }).connect();
  const hello = await client.db('admin').command({ hello: 1 });
  if (hello.setName !== 'scottErpLocal' || !hello.isWritablePrimary)
    throw Error('INSTANCE_REFUSED');
  const db = client.db(source),
    names = (await db.listCollections({}, { nameOnly: true }).toArray())
      .map((r) => r.name)
      .filter((n) => !n.startsWith('system.'))
      .sort();
  if (!names.includes('migrations') || names.length > 150) throw Error('SOURCE_SCHEMA_REFUSED');
  const collections = [],
    indexes = {};
  for (const name of names) indexes[name] = await db.collection(name).indexes();
  const session = client.startSession();
  try {
    await session.withTransaction(
      async () => {
        collections.length = 0;
        for (const name of names) {
          const docs = await db
            .collection(name)
            .find({}, { session })
            .sort({ _id: 1 })
            .limit(100001)
            .toArray();
          if (docs.length > 100000) throw Error('BACKUP_SIZE_LIMIT');
          collections.push({
            name,
            docs: BSON.EJSON.serialize(docs, { relaxed: false }),
            indexes: indexes[name],
          });
        }
      },
      {
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
        maxCommitTimeMS: 5000,
      },
    );
  } finally {
    await session.endSession();
  }
  const rows = (name) =>
    BSON.EJSON.deserialize(collections.find((c) => c.name === name)?.docs ?? [], {
      relaxed: false,
    });
  if (
    rows('registryRecords').some((r) => r.data?.source !== 'SyntheticLocal') ||
    rows('users').some((u) => !/\.(test|invalid)$/.test(u.email))
  )
    throw Error('SYNTHETIC_SOURCE_REQUIRED');
  const objects = new Map();
  for (const name of ['learningFiles', 'communicationFiles', 'expenseFiles'])
    for (const f of rows(name))
      objects.set(`learning/${f.objectKey}`, { digest: f.digest, bytes: f.bytes, optional: false });
  for (const r of rows('protectedResources'))
    if (r.objectKey) objects.set(r.objectKey, { optional: false });
  const reportJobs = new Map(rows('reportJobs').map((j) => [j._id, j]));
  for (const r of rows('reportArtifacts')) {
    const job = reportJobs.get(r.jobId);
    objects.set(`reports/${source}/${r.objectKey}`, {
      digest: r.hash,
      bytes: r.bytes,
      optional:
        new Date(r.expiresAt) <= new Date() ||
        job?.state === 'Expired' ||
        new Date(job?.expiresAt ?? 0) <= new Date(),
    });
  }
  const files = [];
  let totalBytes = 0,
    expiredMissing = 0;
  stage = 'source-files';
  for (const [key, expected] of objects) {
    // Expired generated PDFs are reproducible cache objects. Their immutable DB
    // snapshots/metadata stay in the backup; ordinary attachments never skip.
    if (expected.optional) {
      expiredMissing++;
      continue;
    }
    const path = filePath(key);
    let bytes;
    try {
      const actual = await realpath(path);
      inside(await realpath(privateRoot), actual);
      if ((await lstat(path)).isSymbolicLink()) throw Error('FILE_SYMLINK_REFUSED');
      bytes = await readFile(path);
    } catch (error) {
      if (error.code === 'ENOENT' && expected.optional) {
        expiredMissing++;
        continue;
      }
      throw error;
    }
    if (
      (expected.digest && expected.digest !== hash(bytes)) ||
      (expected.bytes !== undefined && Number(expected.bytes) !== bytes.length)
    )
      throw Error('SOURCE_FILE_INTEGRITY');
    totalBytes += bytes.length;
    if (totalBytes > 50 * 1024 * 1024) throw Error('BACKUP_SIZE_LIMIT');
    files.push({ key, digest: hash(bytes), bytes: bytes.toString('base64') });
  }
  const plain = Buffer.from(JSON.stringify({ version: 1, run, source, collections, files }));
  stage = 'encrypt-backup';
  if (plain.length > 100 * 1024 * 1024) throw Error('BACKUP_SIZE_LIMIT');
  const key = randomBytes(32),
    iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key, iv),
    encrypted = Buffer.concat([cipher.update(gzipSync(plain)), cipher.final()]),
    archive = Buffer.concat([Buffer.from('ERPBACKUP1'), iv, cipher.getAuthTag(), encrypted]);
  await writeFile(resolve(folder, 'backup.aes'), archive, { flag: 'wx', mode: 0o600 });
  await writeFile(resolve(folder, 'restore-key.txt'), key.toString('hex'), {
    flag: 'wx',
    mode: 0o600,
  });
  // Validate authenticated decryption, then restore from the persisted backup, not memory sources.
  const saved = await readFile(resolve(folder, 'backup.aes')),
    savedKey = Buffer.from(await readFile(resolve(folder, 'restore-key.txt'), 'utf8'), 'hex');
  function decrypt(bytes) {
    if (bytes.subarray(0, 10).toString() !== 'ERPBACKUP1') throw Error('BACKUP_FORMAT');
    const d = createDecipheriv('aes-256-gcm', savedKey, bytes.subarray(10, 22));
    d.setAuthTag(bytes.subarray(22, 38));
    return gunzipSync(Buffer.concat([d.update(bytes.subarray(38)), d.final()]), {
      maxOutputLength: 100 * 1024 * 1024,
    });
  }
  const tampered = Buffer.from(saved);
  tampered[tampered.length - 1] ^= 1;
  let rejected = false;
  try {
    decrypt(tampered);
  } catch {
    rejected = true;
  }
  if (!rejected) throw Error('BACKUP_AUTHENTICATION_FAILED');
  const restored = JSON.parse(decrypt(saved).toString('utf8'));
  if (
    restored.version !== 1 ||
    restored.source !== source ||
    restored.run !== run ||
    !/^scott_erp_test_restore_[a-f0-9]{32}$/.test(target)
  )
    throw Error('RESTORE_BOUNDARY');
  const targetDb = client.db(target);
  stage = 'restore-documents';
  if ((await targetDb.listCollections().toArray()).length) throw Error('NONEMPTY_TARGET_REFUSED');
  let documents = 0,
    indexCount = 0;
  for (const c of restored.collections) {
    if (!names.includes(c.name)) throw Error('RESTORE_COLLECTION_REFUSED');
    await targetDb.createCollection(c.name);
    const docs = BSON.EJSON.deserialize(c.docs, { relaxed: false });
    for (let i = 0; i < docs.length; i += 500)
      await targetDb.collection(c.name).insertMany(docs.slice(i, i + 500), { ordered: true });
    const back = await targetDb.collection(c.name).find().sort({ _id: 1 }).toArray();
    if (
      hash(Buffer.from(BSON.EJSON.stringify(back, { relaxed: false }))) !==
      hash(Buffer.from(BSON.EJSON.stringify(docs, { relaxed: false })))
    )
      throw Error('RESTORE_DOCUMENT_MISMATCH');
    documents += docs.length;
  }
  // Verify all document hashes before re-enabling normal TTL expiration of transient rows.
  for (const c of restored.collections)
    for (const index of c.indexes) {
      stage = 'restore-indexes';
      if (index.name === '_id_') continue;
      const { key: keys, v, ns, ...options } = index;
      void v;
      void ns;
      await targetDb.collection(c.name).createIndex(keys, options);
      indexCount++;
    }
  const restoredFiles = resolve(folder, 'restored-files');
  for (const f of restored.files) {
    filePath(f.key);
    const path = resolve(restoredFiles, ...f.key.split('/'));
    inside(restoredFiles, path);
    await mkdir(resolve(path, '..'), { recursive: true, mode: 0o700 });
    await writeFile(path, Buffer.from(f.bytes, 'base64'), { flag: 'wx', mode: 0o600 });
    if (hash(await readFile(path)) !== f.digest) throw Error('RESTORE_FILE_MISMATCH');
  }
  const scoped = s.databases[source].runtime,
    runtimeUrl = new URL(
      `mongodb://127.0.0.1:27028/${source}?replicaSet=scottErpLocal&authSource=${source}`,
    );
  runtimeUrl.username = scoped.username;
  runtimeUrl.password = scoped.password;
  const runtime = await new MongoClient(runtimeUrl.href).connect();
  let denied = false;
  try {
    await runtime.db(target).collection('users').findOne();
  } catch (error) {
    denied = error.code === 13;
  } finally {
    await runtime.close();
  }
  if (!denied) throw Error('RESTORE_RUNTIME_ISOLATION_FAILED');
  const result = {
    run,
    source,
    target,
    collections: restored.collections.length,
    documents,
    indexes: indexCount,
    files: files.length,
    fileBytes: totalBytes,
    expiredGeneratedFilesExcluded: expiredMissing,
    encryptedArchiveBytes: archive.length,
    archiveSha256: hash(archive),
    tamperRejected: rejected,
    runtimeCrossDatabaseDenied: denied,
    overwrittenSources: 0,
    deletedDatabases: 0,
    at: new Date().toISOString(),
  };
  await writeFile(resolve(folder, 'evidence.json'), JSON.stringify(result, null, 2), {
    flag: 'wx',
    mode: 0o600,
  });
  console.log(JSON.stringify(result));
} catch (error) {
  // Native DB errors can carry connection details; never print raw error/stack/config.
  console.error(
    JSON.stringify({
      event: 'ERP_RESTORE_DRILL_FAILED',
      stage,
      code: /^[A-Z_]+$/.test(error.message)
        ? error.message
        : 'LOCAL_DEPENDENCY_OR_INTEGRITY_FAILURE',
      dependencyCode:
        typeof error.code === 'number' || /^[A-Z0-9_]+$/.test(error.code ?? '')
          ? error.code
          : undefined,
      run,
    }),
  );
  process.exitCode = 1;
} finally {
  await client?.close();
}
