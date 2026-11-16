import { describe, it, expect, vi } from 'vitest';
import { localTextScanner, scanClamAv, scanFileBuffer } from '@/server/antivirus';
import * as configModule from '@/server/config';

describe('ERP Antivirus Security Architecture', () => {
  it('localTextScanner validates clean synthetic documents and rejects suspicious content', async () => {
    // Valid synthetic text
    const clean = Buffer.from('Synthetic approved class syllabus and lecture notes.');
    expect(await localTextScanner.scan(clean)).toBe(true);

    // Missing 'Synthetic ' prefix
    const noPrefix = Buffer.from('Ordinary unverified lecture notes.');
    expect(await localTextScanner.scan(noPrefix)).toBe(false);

    // EICAR / malware signature
    const eicar = Buffer.from(
      'Synthetic X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*',
    );
    expect(await localTextScanner.scan(eicar)).toBe(false);

    // HTML / Script injection
    const script = Buffer.from('Synthetic <script>alert(1)</script>');
    expect(await localTextScanner.scan(script)).toBe(false);

    // Binary / null byte
    const binary = Buffer.from([0x53, 0x79, 0x6e, 0x74, 0x68, 0x65, 0x74, 0x69, 0x63, 0x00, 0x41]);
    expect(await localTextScanner.scan(binary)).toBe(false);
  });

  it('scanClamAv safely reports Unavailable when ClamAV daemon is unreachable', async () => {
    // Connecting to an unreachable port returns 'Unavailable' rather than throwing uncaught exception
    const result = await scanClamAv(Buffer.from('Synthetic test'), '127.0.0.1', 65530, 200);
    expect(result).toBe('Unavailable');
  });

  it('scanFileBuffer fails closed in PRODUCTION if ClamAV daemon is unavailable', async () => {
    vi.spyOn(configModule, 'config').mockReturnValue({
      ERP_MODE: 'PRODUCTION',
      ERP_ANTIVIRUS_PROVIDER: 'clamav',
      ERP_CLAMAV_HOST: '127.0.0.1',
      ERP_CLAMAV_PORT: 65530,
    } as ReturnType<typeof configModule.config>);

    try {
      const result = await scanFileBuffer(Buffer.from('Synthetic document'));
      expect(result).toBe('Unavailable');
    } finally {
      vi.restoreAllMocks();
    }
  });

  it('scanFileBuffer falls back to localTextScanner when ERP_ANTIVIRUS_PROVIDER is synthetic', async () => {
    vi.spyOn(configModule, 'config').mockReturnValue({
      ERP_MODE: 'LOCAL_TEST',
      ERP_ANTIVIRUS_PROVIDER: 'synthetic',
    } as ReturnType<typeof configModule.config>);

    try {
      const cleanResult = await scanFileBuffer(Buffer.from('Synthetic compliant text.'));
      expect(cleanResult).toBe('Passed');

      const dirtyResult = await scanFileBuffer(Buffer.from('Synthetic <malicious>'));
      expect(dirtyResult).toBe('Rejected');
    } finally {
      vi.restoreAllMocks();
    }
  });
});
