import './environment';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import mongoose from 'mongoose';
import { chromium } from '@playwright/test';
const root = resolve('../..'),
  data = resolve(root, '.local/resilience', String(Date.now())),
  output = resolve(root, process.env.SCOTT_RESILIENCE_EVIDENCE_DIR ?? 'docs/evidence/phase-24');
const mongoBinary =
    process.env.MONGOD_BINARY ??
    (process.platform === 'win32'
      ? 'C:/Program Files/MongoDB/Server/8.3/bin/mongod.exe'
      : 'mongod'),
  mailBinary = process.env.MAILPIT_BINARY ?? resolve(root, '.local/bin/mailpit.exe');
const uri = `mongodb://127.0.0.1:27019/scott_resilience_${Date.now()}`,
  origin = 'http://localhost:4300';
const environment: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: 'production',
  MONGODB_URI: uri,
  APP_URL: origin,
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '1026',
  SMTP_SECURE: 'false',
  SMTP_USER: '',
  SMTP_PASSWORD: '',
  EMAIL_FROM: 'engineering@local.invalid',
  EDITORIAL_EMAIL: 'engineering-inbox@local.invalid',
  HOSTNAME: '127.0.0.1',
  PORT: '4300',
  PUBLIC_INDEXING: 'false',
};
const children: ChildProcess[] = [],
  checks: string[] = [];
await mkdir(data, { recursive: true });
await mkdir(output, { recursive: true });
function start(binary: string, args: string[], env = environment) {
  const child = spawn(binary, args, { env, windowsHide: true, stdio: 'ignore' });
  children.push(child);
  child.on('error', () => {});
  return child;
}
async function until(check: () => Promise<boolean>, timeout = 40000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try {
      if (await check()) return;
    } catch {}
    await new Promise((ok) => setTimeout(ok, 250));
  }
  throw new Error('Timed out waiting for owned local service.');
}
const startMongo = () =>
  start(mongoBinary, [
    '--dbpath',
    data,
    '--bind_ip',
    '127.0.0.1',
    '--port',
    '27019',
    '--logpath',
    resolve(data, 'mongo.log'),
    '--logappend',
  ]);
const startMail = () =>
  start(mailBinary, [
    '--smtp',
    '127.0.0.1:1026',
    '--listen',
    '127.0.0.1:8026',
    '--database',
    resolve(data, 'mailpit.db'),
  ]);
async function mongoReady() {
  let c;
  try {
    c = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 500 }).asPromise();
    await c.db!.admin().ping();
    return true;
  } finally {
    await c?.close();
  }
}
async function shutdownMongo() {
  const c = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 1000 }).asPromise();
  try {
    await c.db!.admin().command({ shutdown: 1 });
  } catch (error) {
    if (!(error instanceof Error && /MongoNetwork|MongoServerSelection/.test(error.name)))
      throw error;
  } finally {
    await c.close().catch(() => {});
  }
}
async function stop(child: ChildProcess) {
  if (child.exitCode !== null) return;
  child.kill();
  await until(async () => child.exitCode !== null || child.signalCode !== null, 10000);
}
let mongo: ChildProcess | undefined,
  browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  mongo = startMongo();
  await until(mongoReady);
  let mail = startMail();
  await until(async () => (await fetch('http://127.0.0.1:8026/api/v1/messages')).ok);
  start(process.execPath, ['scripts/start-private-production.mjs']);
  await until(async () => (await fetch(`${origin}/api/health`)).status === 200);
  checks.push('Production standalone health 200 with owned isolated MongoDB/Mailpit');
  browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {});
  const page = await browser.newPage();
  await page.goto(`${origin}/news`);
  await shutdownMongo();
  await until(async () => mongo!.exitCode !== null);
  mongo = undefined;
  const failure = await fetch(`${origin}/api/health`);
  if (failure.status !== 503) throw new Error(`Outage health returned ${failure.status}`);
  const body = await failure.json();
  if (!body.requestId || JSON.stringify(body).includes('mongodb://'))
    throw new Error('Unsafe outage response.');
  await page.reload();
  await page.getByRole('button', { name: 'Retry', exact: true }).waitFor();
  await page.screenshot({ path: resolve(output, 'database-outage.png'), fullPage: true });
  checks.push('MongoDB stopped: health 503/request ID, safe public outage with working Retry');
  mongo = startMongo();
  await until(mongoReady);
  await until(async () => (await fetch(`${origin}/api/health`)).status === 200);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await page.getByText('No news published yet.', { exact: true }).waitFor();
  await page.screenshot({ path: resolve(output, 'database-recovered.png'), fullPage: true });
  checks.push('Same app reconnects after MongoDB restart; Retry returns truthful content');
  await stop(mail);
  const key = crypto.randomUUID(),
    payload = {
      name: 'Synthetic resilience sender',
      email: 'resilience@example.test',
      message: 'Synthetic outage test only.',
      consent: true,
    };
  const submit = () =>
    fetch(`${origin}/api/contact`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify(payload),
    });
  const receipt = await submit();
  if (receipt.status !== 201) throw new Error(`SMTP outage submission returned ${receipt.status}`);
  const saved = (await receipt.json()).data;
  if (saved.notificationStatus !== 'pending' || saved.acknowledgmentStatus !== 'pending')
    throw new Error('Failed delivery not queued.');
  const repeat = await submit();
  if (repeat.status !== 200) throw new Error('Idempotent retry failed.');
  const c = await mongoose.createConnection(uri).asPromise();
  try {
    if ((await c.collection('contactinquiries').countDocuments()) !== 1)
      throw new Error('Repeated submission duplicated data.');
  } finally {
    await c.close();
  }
  checks.push(
    'Real SMTP outage: saved once, 201 receipt/pending delivery, repeated key 200/no duplicate',
  );
  mail = startMail();
  await until(async () => (await fetch('http://127.0.0.1:8026/api/v1/messages')).ok);
  await new Promise<void>((ok, fail) => {
    const child = start(process.execPath, [
      '--conditions=react-server',
      '--import',
      'tsx',
      'scripts/retry-email.ts',
    ]);
    child.once('exit', (code) => (code === 0 ? ok() : fail(new Error('Retry CLI failed.'))));
  });
  const inbox = await (await fetch('http://127.0.0.1:8026/api/v1/messages')).json();
  if (inbox.total !== 2)
    throw new Error(`Expected two independently queued email legs, got ${inbox.total}`);
  checks.push(
    'Mailpit restart + retry CLI delivers both queued email legs; no external-delivery claim',
  );
  await writeFile(
    resolve(output, 'resilience.json'),
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        checks,
        passed: checks.length === 5,
        dataPreserved: true,
        privateDataExcluded: true,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(JSON.stringify({ passed: checks.length, checks }));
} finally {
  await browser?.close();
  if (mongo) await shutdownMongo().catch(() => {});
  for (const child of children.reverse())
    if (child.exitCode === null) await stop(child).catch(() => {});
}
