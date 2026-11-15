// Restore an existing authenticated local archive into a NEW isolated database.
// Requires operator state and the private archive key. Never contacts a remote host,
// drops databases, restores in place, or prints archive contents/credentials.
import mongoose from 'mongoose';
import { randomUUID, createHash, createDecipheriv } from 'node:crypto';
import { readFile, writeFile, mkdir, realpath, lstat } from 'node:fs/promises';
import { resolve, relative, isAbsolute, sep } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { state, local } from './local.mjs';
const { MongoClient, BSON } = mongoose.mongo;
const input = process.argv[2],
  run = randomUUID(),
  target = `scott_erp_test_restore_${run.replaceAll('-', '')}`,
  root = resolve(local, 'restore-drills'),
  archiveFolder = resolve(root, input ?? ''),
  output = resolve(root, run),
  hash = (b) => createHash('sha256').update(b).digest('hex');
let client;
function inside(base, path) {
  const r = relative(base, path);
  if (!r || r.startsWith('..') || isAbsolute(r)) throw Error('PATH_REFUSED');
}
try {
  if (!/^[a-f0-9-]{36}$/.test(input ?? '')) throw Error('EXACT_ARCHIVE_RUN_REQUIRED');
  inside(root, archiveFolder);
  if (
    (await lstat(archiveFolder)).isSymbolicLink() ||
    !(await realpath(archiveFolder)).startsWith((await realpath(root)) + sep)
  )
    throw Error('ARCHIVE_PATH_REFUSED');
  const archive = await readFile(resolve(archiveFolder, 'backup.aes')),
    key = Buffer.from(await readFile(resolve(archiveFolder, 'restore-key.txt'), 'utf8'), 'hex');
  if (
    archive.length > 100 * 1024 * 1024 ||
    archive.subarray(0, 10).toString() !== 'ERPBACKUP1' ||
    key.length !== 32
  )
    throw Error('BACKUP_FORMAT');
  const d = createDecipheriv('aes-256-gcm', key, archive.subarray(10, 22));
  d.setAuthTag(archive.subarray(22, 38));
  const payload = JSON.parse(
    gunzipSync(Buffer.concat([d.update(archive.subarray(38)), d.final()]), {
      maxOutputLength: 100 * 1024 * 1024,
    }).toString('utf8'),
  );
  if (
    payload.version !== 1 ||
    payload.run !== input ||
    !['scott_erp_demo', 'scott_erp_test_identity'].includes(payload.source) ||
    !Array.isArray(payload.collections) ||
    payload.collections.length > 150 ||
    !Array.isArray(payload.files)
  )
    throw Error('BACKUP_BOUNDARY');
  await mkdir(output, { mode: 0o700 });
  if (process.platform === 'win32') {
    const sid = execFileSync('whoami.exe', ['/user', '/fo', 'csv', '/nh'], {
      encoding: 'utf8',
      windowsHide: true,
    }).match(/S-1-5-[\d-]+/)?.[0];
    if (!sid) throw Error('LOCAL_ACL_UNAVAILABLE');
    execFileSync(
      'icacls.exe',
      [output, '/inheritance:r', '/grant:r', `*${sid}:(OI)(CI)F`, '*S-1-5-18:(OI)(CI)F'],
      { stdio: 'ignore', windowsHide: true },
    );
  }
  const s = state(),
    uri = new URL('mongodb://127.0.0.1:27028/admin?authSource=admin&replicaSet=scottErpLocal');
  uri.username = s.admin.username;
  uri.password = s.admin.password;
  client = await new MongoClient(uri.href, { serverSelectionTimeoutMS: 4000 }).connect();
  const hello = await client.db('admin').command({ hello: 1 });
  if (hello.setName !== 'scottErpLocal' || !hello.isWritablePrimary)
    throw Error('INSTANCE_REFUSED');
  const db = client.db(target);
  if ((await db.listCollections().toArray()).length) throw Error('NONEMPTY_TARGET_REFUSED');
  let documents = 0,
    indexes = 0,
    files = 0,
    fileBytes = 0;
  for (const c of payload.collections) {
    if (
      !/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(c.name) ||
      !Array.isArray(c.docs) ||
      c.docs.length > 100000
    )
      throw Error('COLLECTION_REFUSED');
    const rows = BSON.EJSON.deserialize(c.docs, { relaxed: false });
    if (c.name === 'users' && rows.some((u) => !/\.(test|invalid)$/.test(u.email)))
      throw Error('SYNTHETIC_SOURCE_REQUIRED');
    if (c.name === 'registryRecords' && rows.some((r) => r.data?.source !== 'SyntheticLocal'))
      throw Error('SYNTHETIC_SOURCE_REQUIRED');
    await db.createCollection(c.name);
    for (let i = 0; i < rows.length; i += 500)
      await db.collection(c.name).insertMany(rows.slice(i, i + 500), { ordered: true });
    const restored = await db.collection(c.name).find().sort({ _id: 1 }).toArray();
    if (
      hash(Buffer.from(BSON.EJSON.stringify(rows, { relaxed: false }))) !==
      hash(Buffer.from(BSON.EJSON.stringify(restored, { relaxed: false })))
    )
      throw Error('RESTORE_DOCUMENT_MISMATCH');
    documents += rows.length;
  }
  for (const c of payload.collections)
    for (const index of c.indexes) {
      if (index.name === '_id_') continue;
      const { key: keys, v, ns, ...options } = index;
      void v;
      void ns;
      await db.collection(c.name).createIndex(keys, options);
      indexes++;
    }
  const fileRoot = resolve(output, 'restored-files');
  for (const f of payload.files) {
    if (
      !/^(?:[a-f0-9]{48}|learning\/[a-f0-9]{64}|reports\/scott_erp_(?:demo|test_identity)\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.(?:pdf|zip))$/.test(
        f.key,
      )
    )
      throw Error('OBJECT_REFUSED');
    const path = resolve(fileRoot, ...f.key.split('/')),
      bytes = Buffer.from(f.bytes, 'base64');
    inside(fileRoot, path);
    fileBytes += bytes.length;
    if (fileBytes > 50 * 1024 * 1024 || hash(bytes) !== f.digest)
      throw Error('RESTORE_FILE_MISMATCH');
    await mkdir(resolve(path, '..'), { recursive: true, mode: 0o700 });
    await writeFile(path, bytes, { flag: 'wx', mode: 0o600 });
    if (hash(await readFile(path)) !== f.digest) throw Error('RESTORE_FILE_MISMATCH');
    files++;
  }
  const result = {
    sourceArchive: input,
    run,
    target,
    source: payload.source,
    sourceDatabaseRead: false,
    collections: payload.collections.length,
    documents,
    indexes,
    files,
    fileBytes,
    archiveSha256: hash(archive),
    overwrittenSources: 0,
    deletedDatabases: 0,
    at: new Date().toISOString(),
  };
  await writeFile(resolve(output, 'evidence.json'), JSON.stringify(result, null, 2), {
    flag: 'wx',
    mode: 0o600,
  });
  console.log(JSON.stringify(result));
} catch (error) {
  console.error(
    JSON.stringify({
      event: 'ERP_ARCHIVE_RESTORE_FAILED',
      code: /^[A-Z_]+$/.test(error.message)
        ? error.message
        : 'LOCAL_DEPENDENCY_OR_INTEGRITY_FAILURE',
      run,
    }),
  );
  process.exitCode = 1;
} finally {
  await client?.close();
}
