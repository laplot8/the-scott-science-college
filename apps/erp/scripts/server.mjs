import { createServer as createHttpsServer } from 'node:https';
import { createServer as createHttpServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import net from 'node:net';
import dotenv from 'dotenv';
import { local, app } from './local.mjs';
dotenv.config({ path: resolve(app, process.env.ERP_ENV_FILE ?? '.env.local'), quiet: true });
const mode = process.argv[2];
process.env.NODE_ENV ??= mode === 'start' ? 'production' : 'development';
const origin = new URL(process.env.ERP_APP_ORIGIN ?? '');
if (
  origin.hostname !== '127.0.0.2' ||
  origin.protocol !== 'https:' ||
  !['3443', '3444'].includes(origin.port)
)
  throw new Error('ERP_ORIGIN_REFUSED');
const hintPort = origin.port === '3444' ? 3101 : 3100;
async function assertFree(port) {
  await new Promise((ok, fail) => {
    const s = net.createServer();
    s.once('error', fail);
    s.listen(port, '127.0.0.2', () => s.close(ok));
  });
}
await assertFree(hintPort);
await assertFree(Number(origin.port));
let handler;
const secure = createHttpsServer(
  {
    key: readFileSync(resolve(local, 'tls/key.pem')),
    cert: readFileSync(resolve(local, 'tls/cert.pem')),
  },
  (req, res) => {
    if (req.headers.host !== origin.host) {
      res.writeHead(421).end();
      return;
    }
    void handler(req, res);
  },
);
const { default: next } = await import('next');
const application = next({
  dev: mode !== 'start',
  webpack: mode !== 'start',
  dir: app,
  hostname: '127.0.0.2',
  port: Number(origin.port),
  httpServer: secure,
});
await application.prepare();
handler = application.getRequestHandler();
const hint = createHttpServer((req, res) => {
  res
    .writeHead(403, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' })
    .end('Use the separate ERP HTTPS origin.');
});
await new Promise((r) => hint.listen(hintPort, '127.0.0.2', r));
await new Promise((r) => secure.listen(Number(origin.port), '127.0.0.2', r));
const worker = spawn(
  process.execPath,
  ['--conditions=react-server', '--import', 'tsx', 'scripts/worker.ts', '--watch'],
  { cwd: app, env: process.env, windowsHide: true, stdio: 'ignore' },
);
worker.on('error', () =>
  console.info(JSON.stringify({ event: 'erp.worker.failed', code: 'LOCAL_WORKER_UNAVAILABLE' })),
);
process.on('exit', () => worker.kill());
console.log(
  `ERP ${mode} ready at ${origin.origin}; local certificate not installed in system trust.`,
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    secure.close();
    hint.close();
    worker.kill();
    void application.close().then(() => process.exit(0));
  });
