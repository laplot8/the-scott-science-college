import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { config as loadEnv } from 'dotenv';
import mongoose from 'mongoose';
import { localImageFixture } from '../tests/fixtures/media';

loadEnv({ path: '.env.local', quiet: true });
const label = process.env.SCOTT_IMAGE_APPROVAL_LABEL ?? 'after';
const buildDirectory = process.env.SCOTT_BUILD_DIR ?? '.next';
if (!['.next', '.next-engineering'].includes(buildDirectory))
  throw new Error('Unsupported build directory.');
if (!/^[a-z0-9-]+$/.test(label)) throw new Error('Invalid evidence label.');
const uri = `mongodb://127.0.0.1:27018/scott_media_cache_${Date.now()}`;
const out = resolve('../../docs/evidence/master-03/security');
await mkdir(out, { recursive: true });
const db = await mongoose.createConnection(uri).asPromise();
const server = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '4600'],
  {
    env: {
      ...process.env,
      NODE_ENV: 'production',
      MONGODB_URI: uri,
      APP_URL: 'http://127.0.0.1:4600',
      PUBLIC_INDEXING: 'false',
      SCOTT_BUILD_DIR: buildDirectory,
    },
    stdio: ['ignore', 'ignore', 'ignore'],
    windowsHide: true,
  },
);
let childError: Error | null = null;
server.on('error', (error) => {
  childError = error;
});
try {
  const deadline = Date.now() + 60000;
  while (true) {
    if (childError) throw childError;
    if (server.exitCode !== null) throw new Error('Owned image review server exited.');
    try {
      if ((await fetch('http://127.0.0.1:4600/api/health')).ok) break;
    } catch {
      /* Starting. */
    }
    if (Date.now() > deadline) throw new Error('Owned image review server not ready.');
    await setTimeout(500);
  }
  const fixture = await localImageFixture(177, 200, 100);
  const inserted = await db.collection('assetrecords').insertOne({
    ...fixture,
    rightsStatus: 'approved',
    approvedBy: new mongoose.Types.ObjectId(),
    consentRequired: true,
    consentApproved: true,
  });
  const resource = `/api/media/${inserted.insertedId}`;
  const legacyUrl = `http://127.0.0.1:4600/_next/image?url=${encodeURIComponent(resource)}&w=256&q=75`;
  const optimized =
    label === 'before' ? legacyUrl : `http://127.0.0.1:4600${resource}/optimized?w=256&q=75`;
  const read = async (url: string) => {
    const response = await fetch(url, { headers: { Accept: 'image/webp' } });
    const bytes = await response.arrayBuffer();
    return {
      status: response.status,
      cache: response.headers.get('x-scott-image-cache') ?? response.headers.get('x-nextjs-cache'),
      cacheControl: response.headers.get('cache-control'),
      type: response.headers.get('content-type'),
      bytes: bytes.byteLength,
    };
  };
  const first = await read(optimized),
    warm = await read(optimized);
  await db
    .collection('assetrecords')
    .updateOne({ _id: inserted.insertedId }, { $set: { consentApproved: false } });
  const directAfterWithdrawal = await read(`http://127.0.0.1:4600${resource}`);
  const optimizedAfterWithdrawal = await read(optimized);
  const legacyOptimizer = label === 'before' ? undefined : await read(legacyUrl);
  const report = {
    label,
    checkedAt: new Date().toISOString(),
    isolatedDatabase: db.name,
    first,
    warm,
    directAfterWithdrawal,
    optimizedAfterWithdrawal,
    legacyOptimizer,
    delivery: label === 'before' ? 'legacy public optimizer' : 'direct live-approval resize route',
  };
  await writeFile(
    resolve(out, `image-approval-${label}.json`),
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(JSON.stringify(report));
  if (
    label !== 'before' &&
    (first.status !== 200 ||
      warm.status !== 200 ||
      directAfterWithdrawal.status !== 404 ||
      optimizedAfterWithdrawal.status !== 404 ||
      legacyOptimizer?.status !== 404 ||
      !warm.cacheControl?.includes('no-store'))
  )
    throw new Error('Optimized media must recheck consent and prohibit client caching.');
} finally {
  server.kill();
  await db.close();
}
