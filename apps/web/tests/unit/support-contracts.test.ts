import { expect, it } from 'vitest';
import { sanitizePng } from '@/lib/private-submissions/screenshot';
import { signSupportLink, verifySupportLink } from '@/lib/private-submissions/support-links';
import { ticketSchema } from '@/lib/private-submissions/contracts';
import { screenshotPng } from '../fixtures/private';
it('validates PNG structure, strips metadata and refuses corrupt or non-image data', () => {
  expect(sanitizePng(screenshotPng(true))).toEqual(screenshotPng());
  const corrupt = screenshotPng();
  corrupt[50] ^= 1;
  expect(() => sanitizePng(corrupt)).toThrow();
  expect(() => sanitizePng(Buffer.from('<svg onload="alert(1)"/>'))).toThrow();
  expect(() =>
    sanitizePng(Buffer.concat([screenshotPng(), Buffer.from('trailing data')])),
  ).toThrow();
});
it('signs ticket-specific expiring follow-up claims and rejects tampering', () => {
  const reference = `TKT-${crypto.randomUUID()}`,
    token = signSupportLink(reference);
  expect(verifySupportLink(token).reference).toBe(reference);
  expect(() => verifySupportLink(token.slice(0, -1) + (token.endsWith('0') ? '1' : '0'))).toThrow();
  expect(() => verifySupportLink(signSupportLink(reference, Date.now() - 1000))).toThrow();
});
it('permits an omitted name but requires a response email, approved category and safe bounded text', () => {
  const input = {
    category: 'website-bug',
    subject: 'Synthetic issue',
    message: 'Synthetic issue description for local testing.',
    email: 'support@example.test',
    consent: true,
  };
  expect(ticketSchema.parse(input).name).toBe('');
  expect(ticketSchema.safeParse({ ...input, email: '' }).success).toBe(false);
  expect(ticketSchema.safeParse({ ...input, category: 'private-student-complaint' }).success).toBe(
    false,
  );
  expect(ticketSchema.safeParse({ ...input, message: '<script>bad</script>' }).success).toBe(false);
});
