import https from 'node:https';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const directory = resolve('.local/quality-tls');
await mkdir(directory, { recursive: true });
const key = resolve(directory, 'localhost.key'),
  cert = resolve(directory, 'localhost.crt');
const config = resolve(directory, 'openssl.cnf');
await writeFile(config, '[req]\ndistinguished_name=dn\n[dn]\nCN=localhost\n');
const binary =
  process.env.OPENSSL_BINARY ??
  (process.platform === 'win32' ? 'C:/Program Files/Git/usr/bin/openssl.exe' : 'openssl');
const generated = spawnSync(
  binary,
  [
    'req',
    '-config',
    config,
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-keyout',
    key,
    '-out',
    cert,
    '-days',
    '2',
    '-subj',
    '/CN=localhost',
    '-addext',
    'subjectAltName=DNS:localhost,IP:127.0.0.1',
  ],
  { stdio: 'ignore', windowsHide: true },
);
if (generated.status !== 0)
  throw new Error('OpenSSL is required for the isolated local HTTPS quality server.');
const child = spawn(
  process.execPath,
  [
    resolve('node_modules/next/dist/bin/next'),
    'start',
    '--hostname',
    '127.0.0.1',
    '--port',
    '4101',
  ],
  { env: process.env, stdio: 'inherit', windowsHide: true },
);
const server = https.createServer(
  { key: await readFile(key), cert: await readFile(cert) },
  (request, response) => {
    const upstream = http.request(
      {
        hostname: '127.0.0.1',
        port: 4101,
        path: request.url,
        method: request.method,
        headers: { ...request.headers, 'x-forwarded-proto': 'https' },
      },
      (reply) => {
        response.writeHead(reply.statusCode ?? 502, reply.headers);
        reply.pipe(response);
      },
    );
    upstream.on('error', () => {
      if (!response.headersSent) response.writeHead(503);
      response.end('Local audit server is starting.');
    });
    request.pipe(upstream);
  },
);
server.listen(4100, '127.0.0.1');
function close() {
  server.close();
  child.kill();
}
process.on('SIGTERM', close);
process.on('SIGINT', close);
child.on('exit', () => server.close());
