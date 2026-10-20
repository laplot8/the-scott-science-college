import { createServer as httpsServer } from 'node:https';
import { request as httpRequest } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import net from 'node:net';
import next from 'next';
import dotenv from 'dotenv';
import { local, app } from './local.mjs';
dotenv.config({
  path: resolve(app, process.env.ERP_ENV_FILE ?? '.env.local'),
  quiet: true,
  override: false,
});
const mode = process.argv[2];
const origin = new URL(process.env.ERP_APP_ORIGIN ?? '');
if (
  origin.hostname !== '127.0.0.2' ||
  origin.protocol !== 'https:' ||
  !['3443', '3444'].includes(origin.port)
)
  throw new Error('ERP_ORIGIN_REFUSED');
const port = Number(origin.port) === 3444 ? 3101 : 3100;
async function free(p) {
  await new Promise((ok, fail) => {
    const s = net.createServer();
    s.once('error', fail);
    s.listen(p, '127.0.0.2', () => s.close(ok));
  });
}
await free(port);
await free(Number(origin.port));
const application = next({ dev: mode !== 'start', dir: app, hostname: '127.0.0.2', port });
await application.prepare();
const handler = application.getRequestHandler();
const { createServer } = await import('node:http');
const internal = createServer((req, res) => {
  if (req.headers['x-erp-local-proxy'] !== proxyKey) {
    res.writeHead(403).end('Use the ERP TLS origin.');
    return;
  }
  delete req.headers['x-erp-local-proxy'];
  void handler(req, res);
});
const proxyKey = (await import('node:crypto')).randomBytes(32).toString('hex');
await new Promise((r) => internal.listen(port, '127.0.0.2', r));
const secure = httpsServer(
  {
    key: readFileSync(resolve(local, 'tls/key.pem')),
    cert: readFileSync(resolve(local, 'tls/cert.pem')),
  },
  (req, res) => {
    if (req.headers.host !== origin.host) {
      res.writeHead(421).end();
      return;
    }
    const upstream = httpRequest(
      {
        hostname: '127.0.0.2',
        port,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, 'x-erp-local-proxy': proxyKey },
      },
      (response) => {
        res.writeHead(response.statusCode ?? 502, response.headers);
        response.pipe(res);
      },
    );
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(503);
      res.end('ERP temporarily unavailable');
    });
    req.pipe(upstream);
  },
);
secure.on('upgrade', (req, socket, head) => {
  if (req.headers.host !== origin.host) {
    socket.destroy();
    return;
  }
  void application.getUpgradeHandler()(req, socket, head);
});
await new Promise((r) => secure.listen(Number(origin.port), '127.0.0.2', r));
console.log(
  `ERP ${mode} ready at ${origin.origin}; local certificate not installed in system trust.`,
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    secure.close();
    internal.close();
    void application.close().then(() => process.exit(0));
  });
