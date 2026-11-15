import 'server-only';
import { z } from 'zod';
import { registryManager, database } from './store';
import { codeSchema, nameSchema, type RegistryRecord } from './schema';
import { SCHOOL, type Context } from '../identity/types';
import { AppError } from '../http';
export const template = 'code,name\r\nDEMO-STUDENT-001,Synthetic Student Example\r\n';
export function parseCsv(text: string) {
  if (text.length > 12000)
    throw new AppError(
      'CSV_LIMIT',
      400,
      'Preview accepts at most 12,000 characters and 100 data rows.',
    );
  const rows: string[][] = [];
  let row: string[] = [],
    field = '',
    quoted = false,
    closed = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else field += c;
      continue;
    }
    if (c === '"') {
      if (field || closed) throw new AppError('CSV_INVALID', 400, 'Unexpected CSV quote.');
      quoted = true;
    } else if (c === ',' || c === '\n' || c === '\r') {
      row.push(field);
      field = '';
      closed = false;
      if (c !== ',') {
        rows.push(row);
        row = [];
        if (c === '\r' && text[i + 1] === '\n') i++;
      }
    } else {
      if (closed) throw new AppError('CSV_INVALID', 400, 'Unexpected text after a closing quote.');
      field += c;
    }
  }
  if (quoted) throw new AppError('CSV_INVALID', 400, 'Unclosed CSV quote.');
  if (field || row.length || closed) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length > 101) throw new AppError('CSV_LIMIT', 400, 'At most 100 data rows.');
  return rows;
}
export async function previewStudents(context: Context, raw: unknown) {
  await registryManager(context);
  const input = z
    .object({ csv: z.string().max(12000) })
    .strict()
    .parse(raw);
  const rows = parseCsv(input.csv);
  if (rows.shift()?.join(',') !== 'code,name')
    throw new AppError('CSV_HEADERS', 400, 'Use the exact code,name template headers.');
  const seen = new Set<string>(),
    db = await database();
  const results = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i],
      code = codeSchema.safeParse(row[0]),
      name = nameSchema.safeParse(row[1]);
    let error = '';
    if (row.length !== 2) error = 'Expected exactly two columns.';
    else if (!code.success || !name.success)
      error = 'Synthetic DEMO- identifier and Synthetic name are required.';
    if (code.success) {
      if (seen.has(code.data)) error = 'Duplicate identifier within this preview.';
      seen.add(code.data);
      if (
        await db
          .collection<RegistryRecord>('registryRecords')
          .findOne({ schoolId: SCHOOL, 'data.kind': 'Student', 'data.code': code.data })
      )
        error = 'Identifier already exists; no overwrite permitted.';
    }
    results.push({
      row: i + 2,
      code: code.success ? code.data : '',
      name: name.success ? name.data : '',
      valid: !error,
      error,
    });
  }
  return {
    previewOnly: true,
    created: 0,
    accepted: results.filter((r) => r.valid).length,
    rejected: results.filter((r) => !r.valid).length,
    rows: results,
    rollback: 'No database mutation occurred. There is no import commit endpoint.',
  };
}
