import 'server-only';
import net from 'node:net';
import { config } from './config';

// Deliberately narrow synthetic text testing adapter, NOT a general antivirus engine.
// Arbitrary documents/binaries remain blocked until an institutional scanner is approved.
export const localTextScanner = {
  async scan(bytes: Uint8Array): Promise<boolean> {
    let text: string;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      return false;
    }
    return (
      text.startsWith('Synthetic ') &&
      !/[\x00-\x08\x0b\x0c\x0e-\x1f<>]/.test(text) &&
      !/EICAR|MALWARE-TEST|javascript:|data:text\/html/i.test(text)
    );
  },
};

export async function scanClamAv(
  bytes: Uint8Array | Buffer,
  host = '127.0.0.1',
  port = 3310,
  timeoutMs = 5000,
): Promise<'Passed' | 'Rejected' | 'Unavailable'> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let response = '';
    let resolved = false;

    const done = (result: 'Passed' | 'Rejected' | 'Unavailable') => {
      if (!resolved) {
        resolved = true;
        socket.destroy();
        resolve(result);
      }
    };

    socket.setTimeout(timeoutMs);
    socket.connect(port, host);

    socket.on('connect', () => {
      // ClamAV zINSTREAM command with null delimiter
      socket.write('zINSTREAM\0');
      const chunkSize = 2048;
      const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
      for (let offset = 0; offset < buf.length; offset += chunkSize) {
        const chunk = buf.subarray(offset, Math.min(offset + chunkSize, buf.length));
        const len = Buffer.alloc(4);
        len.writeUInt32BE(chunk.length, 0);
        socket.write(len);
        socket.write(chunk);
      }
      // Terminate stream with zero length chunk
      socket.write(Buffer.from([0, 0, 0, 0]));
    });

    socket.on('data', (data) => {
      response += data.toString('utf8');
      if (response.includes('\0') || response.includes('\n')) {
        const clean = response.trim();
        if (clean.includes('OK')) {
          done('Passed');
        } else if (clean.includes('FOUND')) {
          done('Rejected');
        } else {
          done('Unavailable');
        }
      }
    });

    socket.on('timeout', () => done('Unavailable'));
    socket.on('error', () => done('Unavailable'));
    socket.on('close', () => {
      if (!resolved) {
        if (response.includes('OK')) done('Passed');
        else if (response.includes('FOUND')) done('Rejected');
        else done('Unavailable');
      }
    });
  });
}

export async function scanFileBuffer(
  bytes: Uint8Array | Buffer,
): Promise<'Passed' | 'Rejected' | 'Unavailable'> {
  const c = config();
  if (c.ERP_ANTIVIRUS_PROVIDER === 'clamav') {
    const result = await scanClamAv(bytes, c.ERP_CLAMAV_HOST, c.ERP_CLAMAV_PORT);
    if (result === 'Unavailable' && c.ERP_MODE === 'PRODUCTION') {
      // In production, fail-closed: if the scanner is unreachable, return Unavailable
      return 'Unavailable';
    }
    if (result !== 'Unavailable') {
      return result;
    }
  }

  // Fallback to local text scanner for synthetic testing / local environments
  const clean = await localTextScanner.scan(bytes);
  return clean ? 'Passed' : 'Rejected';
}
