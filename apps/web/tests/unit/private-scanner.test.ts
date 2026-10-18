import { expect, it } from 'vitest';
import { createServer, type AddressInfo } from 'node:net';
import { scanBytes } from '@/lib/private-submissions/uploads';
it('fails closed outside local development without antivirus configuration', async () => {
  await expect(
    scanBytes(Buffer.from('fixture'), {
      NODE_ENV: 'production',
      APP_URL: 'https://example.test',
      CLAMAV_PORT: 3310,
    }),
  ).rejects.toMatchObject({ code: 'VERIFICATION_REQUIRED' });
});
it('implements clamd INSTREAM framing and rejects a detection or unavailable scanner', async () => {
  for (const reply of [
    'stream: OK\0',
    'stream: Synthetic-Malware FOUND\0',
    'stream: error ERROR\0',
  ]) {
    let framed = Buffer.alloc(0);
    const server = createServer((socket) => {
      socket.on('data', (bytes) => {
        framed = Buffer.concat([framed, bytes]);
        if (framed.length >= 18 && framed.subarray(-4).equals(Buffer.alloc(4))) socket.end(reply);
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const promise = scanBytes(Buffer.from('fixture'), {
        NODE_ENV: 'production',
        APP_URL: 'https://example.test',
        CLAMAV_HOST: '127.0.0.1',
        CLAMAV_PORT: (server.address() as AddressInfo).port,
      });
      if (reply.includes(' OK')) await expect(promise).resolves.toBe('clamav');
      else
        await expect(promise).rejects.toMatchObject({
          code: reply.includes('FOUND') ? 'UNSUPPORTED_UPLOAD' : 'VERIFICATION_REQUIRED',
        });
      expect(framed.subarray(0, 10).toString()).toBe('zINSTREAM\0');
      expect(framed.readUInt32BE(10)).toBe(7);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }
});
