import { expect, it } from 'vitest';
import { dateSchema, contains, overlaps, registrySchema } from '@/server/registry/schema';
import { parseCsv } from '@/server/registry/preview';
it('validates actual local dates including leap boundaries', () => {
  expect(dateSchema.safeParse('2026-02-29').success).toBe(false);
  expect(dateSchema.safeParse('2028-02-29').success).toBe(true);
  expect(dateSchema.safeParse('2026-13-01').success).toBe(false);
});
it('half-open dates distinguish transfer day and adjacent intervals', () => {
  expect(contains('2026-01-01', '2026-07-01', '2026-07-01')).toBe(false);
  expect(contains('2026-07-01', '2027-01-01', '2026-07-01')).toBe(true);
  expect(overlaps('2026-01-01', '2026-07-01', '2026-07-01', '2027-01-01')).toBe(false);
});
it('CSV parser handles quoted commas, escaped quotes, BOM and CRLF', () => {
  expect(parseCsv('\uFEFFcode,name\r\nDEMO-X,"Synthetic Doe, ""Alex"""\r\n')).toEqual([
    ['code', 'name'],
    ['DEMO-X', 'Synthetic Doe, "Alex"'],
  ]);
});
it('CSV parser refuses malformed quotes and excessive input', () => {
  expect(() => parseCsv('code,name\nDEMO-X,"unclosed')).toThrow('Unclosed CSV quote.');
  expect(() => parseCsv('x'.repeat(12001))).toThrow('Preview accepts at most');
  expect(() => parseCsv('a,b\n'.repeat(103))).toThrow('At most 100 data rows.');
});
it('registry input rejects unsourced or unlabelled real-looking records', () => {
  expect(
    registrySchema.safeParse({
      kind: 'Student',
      code: 'S-1',
      name: 'Actual Person',
      source: 'Website',
    }).success,
  ).toBe(false);
  expect(
    registrySchema.safeParse({
      kind: 'Student',
      code: 'DEMO-S-1',
      name: 'Synthetic Example',
      source: 'SyntheticLocal',
      salary: 123,
    }).success,
  ).toBe(false);
});
