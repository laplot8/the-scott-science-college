import { describe, expect, it } from 'vitest';
import { resumeUpload, validateDocx } from '@/lib/private-submissions/uploads';
import { resumePdf, resumeDocx } from '../fixtures/private';
describe('Private resume allowlist', () => {
  it('accepts actual PDF and bounded OOXML documents', async () => {
    expect(
      (
        await resumeUpload(
          new File([new Uint8Array(resumePdf())], 'resume.pdf', { type: 'application/pdf' }),
        )
      ).mime,
    ).toBe('application/pdf');
    expect(() => validateDocx(resumeDocx())).not.toThrow();
    expect(
      (
        await resumeUpload(
          new File([new Uint8Array(resumeDocx())], 'resume.docx', {
            type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          }),
        )
      ).mime,
    ).toContain('wordprocessingml');
  });
  it('rejects scripts, fake ZIP, compressed malware marker and a corrupt CRC', async () => {
    await expect(
      resumeUpload(
        new File([new Uint8Array(resumePdf()), '/JavaScript'], 'resume.pdf', {
          type: 'application/pdf',
        }),
      ),
    ).rejects.toMatchObject({ code: 'UNSUPPORTED_UPLOAD' });
    expect(() => validateDocx(Buffer.from('PK'.repeat(100)))).toThrow();
    expect(() => validateDocx(resumeDocx(true))).toThrow();
    const corrupt = resumeDocx();
    corrupt[60] ^= 1;
    expect(() => validateDocx(corrupt)).toThrow();
  });
});
