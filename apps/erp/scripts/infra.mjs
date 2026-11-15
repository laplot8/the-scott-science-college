// Local-only infrastructure. Never starts, stops or converts the website database.
import { mkdir, writeFile, open, chmod } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import net from 'node:net';
import mongoose from 'mongoose';
import { local, root, app, state, uri, migrate } from './local.mjs';
import { identityMigration, identityPrivileges } from './identity-schema.mjs';
import { registryMigration, registryPrivileges } from './registry-schema.mjs';
import { schedulingMigration, schedulingPrivileges } from './scheduling-schema.mjs';
import { attendanceMigration, attendancePrivileges } from './attendance-schema.mjs';
import { learningMigration, learningPrivileges } from './learning-schema.mjs';
import { assessmentMigration, assessmentPrivileges } from './assessment-schema.mjs';
import { communicationMigration, communicationPrivileges } from './communications-schema.mjs';
import { feeMigration, feePrivileges } from './fees-schema.mjs';
import { payrollMigration, payrollPrivileges } from './payroll-schema.mjs';
import { aiMigration, aiPrivileges } from './ai-schema.mjs';
import { actionMigration, actionPrivileges } from './ai-actions-schema.mjs';
import { reportMigration, reportPrivileges } from './reports-schema.mjs';
import { financeAccessMigration, financeAccessPrivileges } from './finance-access-schema.mjs';
const { MongoClient } = mongoose.mongo;
const secret = () => randomBytes(32).toString('hex');
await mkdir(local, { recursive: true });
const statePath = resolve(local, 'infrastructure.json');
const existed = existsSync(statePath);
const s = existed
  ? state()
  : {
      admin: { username: 'erp_local_operator', password: secret() },
      databases: Object.fromEntries(
        ['scott_erp_demo', 'scott_erp_test_identity', 'scott_erp_test_e2e'].map((name) => [
          name,
          {
            runtime: { username: 'erp_runtime', password: secret() },
            migrator: { username: 'erp_migrator', password: secret() },
          },
        ]),
      ),
      sessionSecret: randomBytes(48).toString('hex'),
    };
if (!existed) await writeFile(statePath, JSON.stringify(s), { mode: 0o600, flag: 'wx' });
async function protect(path) {
  await chmod(path, 0o600);
  if (process.platform === 'win32') {
    const who = execFileSync('whoami', { encoding: 'utf8', windowsHide: true }).trim();
    execFileSync('icacls', [path, '/inheritance:r', '/grant:r', `${who}:F`], {
      stdio: 'ignore',
      windowsHide: true,
    });
  }
}
await protect(statePath);
const key = resolve(local, 'replica.key');
if (!existsSync(key)) await writeFile(key, randomBytes(512).toString('base64'), { mode: 0o600 });
await protect(key);
async function listening(port, host = '127.0.0.1') {
  return new Promise((ok) => {
    const sock = net.connect({ host, port });
    sock.once('connect', () => {
      sock.destroy();
      ok(true);
    });
    sock.once('error', () => ok(false));
  });
}
function launch(binary, args) {
  const child = spawn(binary, args, { windowsHide: true, detached: true, stdio: 'ignore' });
  child.on('error', () => {});
  child.unref();
  return child.pid;
}
const data = resolve(local, 'mongo-data');
await mkdir(data, { recursive: true });
if (await listening(27028)) {
  if (!existed) throw new Error('ERP_MONGO_PORT_OCCUPIED');
} else {
  const binary =
    process.env.MONGOD_BINARY ??
    (process.platform === 'win32'
      ? 'C:/Program Files/MongoDB/Server/8.3/bin/mongod.exe'
      : 'mongod');
  s.mongoPid = launch(binary, [
    '--dbpath',
    data,
    '--replSet',
    'scottErpLocal',
    '--keyFile',
    key,
    '--bind_ip',
    '127.0.0.1',
    '--port',
    '27028',
    '--logpath',
    resolve(local, 'mongo.log'),
    '--logappend',
  ]);
}
async function waitFor(fn) {
  const until = Date.now() + 45000;
  let last;
  while (Date.now() < until) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  throw new Error(`ERP_INFRA_NOT_READY:${last?.codeName ?? 'timeout'}`);
}
const adminTarget = new URL(
  'mongodb://127.0.0.1:27028/admin?authSource=admin&directConnection=true',
);
adminTarget.username = s.admin.username;
adminTarget.password = s.admin.password;
const adminUri = adminTarget.href;
let admin;
try {
  admin = await new MongoClient(adminUri, { serverSelectionTimeoutMS: 1500 }).connect();
  await admin.db('admin').command({ ping: 1 });
} catch {
  await admin?.close();
  if (existed) {
    // A retained authenticated replica set can be recovering after a restart.
    // Never fall back to unauthenticated initiation/user creation on existing data.
    admin = await waitFor(async () => {
      const client = await new MongoClient(adminUri, { serverSelectionTimeoutMS: 1500 }).connect();
      try {
        await client.db('admin').command({ ping: 1 });
        return client;
      } catch (error) {
        await client.close();
        throw error;
      }
    });
  } else {
    const unauth = await waitFor(() =>
      new MongoClient('mongodb://127.0.0.1:27028/?directConnection=true', {
        serverSelectionTimeoutMS: 1000,
      }).connect(),
    );
    try {
      try {
        await unauth.db('admin').command({
          replSetInitiate: { _id: 'scottErpLocal', members: [{ _id: 0, host: '127.0.0.1:27028' }] },
        });
      } catch (e) {
        if (e.code !== 23) throw e;
      }
      await waitFor(async () => {
        if (!(await unauth.db('admin').command({ hello: 1 })).isWritablePrimary)
          throw new Error('WAIT_PRIMARY');
      });
      await unauth
        .db('admin')
        .command({ createUser: s.admin.username, pwd: s.admin.password, roles: ['root'] });
    } finally {
      await unauth.close();
    }
    admin = await new MongoClient(adminUri, { serverSelectionTimeoutMS: 3000 }).connect();
  }
}
try {
  const hello = await admin.db('admin').command({ hello: 1 });
  if (hello.setName !== 'scottErpLocal') throw new Error('WRONG_ERP_INSTANCE');
  for (const name of Object.keys(s.databases)) {
    const db = admin.db(name);
    const privileges = [
      ...identityPrivileges(name),
      ...registryPrivileges(name),
      ...schedulingPrivileges(name),
      ...attendancePrivileges(name),
      ...learningPrivileges(name),
      ...assessmentPrivileges(name),
      ...communicationPrivileges(name),
      ...feePrivileges(name),
      ...payrollPrivileges(name),
      ...aiPrivileges(name),
      ...actionPrivileges(name),
      ...reportPrivileges(name),
      ...financeAccessPrivileges(name),
    ];
    const roles = await db.command({ rolesInfo: { role: 'erpRuntime', db: name } });
    await db.command({
      [roles.roles.length ? 'updateRole' : 'createRole']: 'erpRuntime',
      privileges,
      roles: [],
    });
    for (const identity of ['runtime', 'migrator']) {
      const u = s.databases[name][identity];
      const users = await db.command({ usersInfo: u.username });
      if (!users.users.length)
        await db.command({
          createUser: u.username,
          pwd: u.password,
          roles: [
            identity === 'runtime'
              ? { role: 'erpRuntime', db: name }
              : { role: 'readWrite', db: name },
          ],
        });
    }
    await migrate(db);
    await identityMigration(db);
    await registryMigration(db);
    await schedulingMigration(db);
    await attendanceMigration(db);
    await learningMigration(db);
    await assessmentMigration(db);
    await communicationMigration(db);
    await feeMigration(db);
    await payrollMigration(db);
    await aiMigration(db);
    await actionMigration(db);
    await reportMigration(db);
    await financeAccessMigration(db);
    const env = `ERP_MODE=${name === 'scott_erp_demo' ? 'DEMO' : 'LOCAL_TEST'}\nERP_APP_ORIGIN=https://127.0.0.2:${name === 'scott_erp_test_e2e' ? '3444' : '3443'}\nERP_DATABASE_NAME=${name}\nERP_MONGODB_URI=${uri(s, name)}\nERP_SESSION_SECRET=${s.sessionSecret}\nERP_FILE_ROOT=.local/private-files\nERP_MAIL_HOST=127.0.0.2\nERP_MAIL_PORT=1035\nERP_EXTERNAL_SENDS_ENABLED=false\nERP_AI_PROVIDER=disabled\n`;
    const target = resolve(
      app,
      name === 'scott_erp_demo'
        ? '.env.local'
        : name === 'scott_erp_test_e2e'
          ? '.env.e2e.local'
          : '.env.test.local',
    );
    if (!existsSync(target)) {
      await writeFile(target, env, { mode: 0o600 });
      await protect(target);
    }
  }
} finally {
  await admin.close();
}
if (!(await listening(1035, '127.0.0.2'))) {
  if (await listening(8035, '127.0.0.2')) throw new Error('ERP_MAIL_PORT_OCCUPIED');
  const binary =
    process.env.MAILPIT_BINARY ??
    (process.platform === 'win32' ? resolve(root, '.local/bin/mailpit.exe') : 'mailpit');
  s.mailPid = launch(binary, [
    '--smtp',
    '127.0.0.2:1035',
    '--listen',
    '127.0.0.2:8035',
    '--database',
    resolve(local, 'mailpit.db'),
  ]);
} else if (!existed) throw new Error('ERP_MAIL_PORT_OCCUPIED');
await waitFor(async () => {
  if (!(await listening(1035, '127.0.0.2'))) throw new Error('MAIL_NOT_READY');
});
const tls = resolve(local, 'tls');
await mkdir(tls, { recursive: true });
if (!existsSync(resolve(tls, 'cert.pem'))) {
  const openssl =
    process.env.OPENSSL_BINARY ??
    (process.platform === 'win32' ? 'C:/Program Files/Git/usr/bin/openssl.exe' : 'openssl');
  const certConfig = resolve(tls, 'openssl.cnf');
  await writeFile(
    certConfig,
    '[req]\ndistinguished_name=dn\nx509_extensions=ext\nprompt=no\n[dn]\nCN=127.0.0.2\n[ext]\nsubjectAltName=IP:127.0.0.2\n',
  );
  execFileSync(
    openssl,
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '30',
      '-config',
      certConfig,
      '-keyout',
      resolve(tls, 'key.pem'),
      '-out',
      resolve(tls, 'cert.pem'),
    ],
    { stdio: 'ignore', windowsHide: true },
  );
  await protect(resolve(tls, 'key.pem'));
}
await writeFile(statePath, JSON.stringify(s), { mode: 0o600 });
// Ensure audit log directory exists without exposing configuration.
await (await open(resolve(local, 'operator.log'), 'a', 0o600)).close();
console.log(
  'ERP isolated authenticated replica set, three scoped local databases, mail sink and local TLS certificate ready. No website data changed.',
);
