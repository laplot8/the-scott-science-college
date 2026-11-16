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
const isProdOrStaging = ['PRODUCTION', 'STAGING'].includes(process.env.ERP_MODE ?? '');
if (isProdOrStaging) {
  if (origin.protocol !== 'https:') throw new Error('ERP_ORIGIN_REFUSED');
} else {
  if (
    origin.hostname !== '127.0.0.2' ||
    origin.protocol !== 'https:' ||
    !['3443', '3444'].includes(origin.port)
  )
    throw new Error('ERP_ORIGIN_REFUSED');
}
const bindHost = isProdOrStaging ? (process.env.ERP_BIND_HOST ?? '0.0.0.0') : '127.0.0.2';
const listenPort = isProdOrStaging
  ? parseInt(process.env.PORT || origin.port || '3443', 10)
  : Number(origin.port);
const hintPort = origin.port === '3444' ? 3101 : 3100;
async function assertFree(port, host = '127.0.0.2') {
  await new Promise((ok, fail) => {
    const s = net.createServer();
    s.once('error', fail);
    s.listen(port, host, () => s.close(ok));
  });
}
if (!isProdOrStaging) {
  await assertFree(hintPort, '127.0.0.2');
  await assertFree(listenPort, '127.0.0.2');
}
let handler;
const tlsTerminatedByProxy = isProdOrStaging && process.env.ERP_TLS_TERMINATED_BY_PROXY === 'true';
const certPath = process.env.ERP_TLS_CERT
  ? resolve(process.env.ERP_TLS_CERT)
  : resolve(local, 'tls/cert.pem');
const keyPath = process.env.ERP_TLS_KEY
  ? resolve(process.env.ERP_TLS_KEY)
  : resolve(local, 'tls/key.pem');

const requestListener = (req, res) => {
  if (!isProdOrStaging && req.headers.host !== origin.host) {
    res.writeHead(421).end();
    return;
  }
  handler(req, res).catch((err) => {
    if (err?.code !== 'ERR_STREAM_PREMATURE_CLOSE') {
      console.error('Request handler error:', err?.message || err);
    }
  });
};

const server = tlsTerminatedByProxy
  ? createHttpServer(requestListener)
  : createHttpsServer(
      {
        key: readFileSync(keyPath),
        cert: readFileSync(certPath),
      },
      requestListener,
    );
server.on('clientError', (err, socket) => {
  if (err.code === 'ECONNRESET' || !socket.writable) return;
  socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});
const { default: next } = await import('next');
const application = next({
  dev: mode !== 'start',
  webpack: mode !== 'start',
  dir: app,
  hostname: bindHost,
  port: listenPort,
  httpServer: server,
});
await application.prepare();
handler = application.getRequestHandler();
const hint = createHttpServer((req, res) => {
  res
    .writeHead(403, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' })
    .end('Use the separate ERP HTTPS origin.');
});
if (!isProdOrStaging) {
  await new Promise((r) => hint.listen(hintPort, '127.0.0.2', r));
}
await new Promise((r) => server.listen(listenPort, bindHost, r));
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
    server.close();
    if (!isProdOrStaging) hint.close();
    worker.kill();
    void application.close().then(() => process.exit(0));
  });
