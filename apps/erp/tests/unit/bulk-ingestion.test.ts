import { describe, it, expect } from 'vitest';
import { parseCsv, validateStudentRows, getStudentCsvTemplate } from '@/server/registry/bulk';
import { formatFriendlyError } from '@/lib/friendly-error';

describe('Bulk Student Ingestion Engine', () => {
  it('parses standard CSV with quotes and commas', () => {
    const csv = `full_name,guardian_name,gender,date_of_birth,program,grade,section\n"Khan, Muhammad",Tariq Khan,Male,2008-05-10,FSc Pre-Medical,11th Grade,Section A`;
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].full_name).toBe('Khan, Muhammad');
    expect(rows[0].guardian_name).toBe('Tariq Khan');
    expect(rows[0].gender).toBe('Male');
    expect(rows[0].date_of_birth).toBe('2008-05-10');
  });

  it('validates rows and reports precise friendly error reasons for invalid fields', () => {
    const rawRows = [
      {
        full_name: 'Ali Ahmed',
        guardian_name: 'Ahmed Hassan',
        gender: 'Male',
        date_of_birth: '2008-02-14',
        program: 'FSc Pre-Engineering',
        grade: '11th Grade',
        section: 'Section A',
      },
      {
        full_name: 'X', // Invalid: too short
        guardian_name: 'Father',
        gender: 'Unknown', // Invalid gender
        date_of_birth: '14-02-2008', // Invalid date format (not YYYY-MM-DD)
        program: 'ICS',
      },
    ];

    const result = validateStudentRows(rawRows);
    expect(result.total).toBe(2);
    expect(result.validCount).toBe(1);
    expect(result.invalidCount).toBe(1);

    expect(result.rows[0].isValid).toBe(true);
    expect(result.rows[0].errors).toHaveLength(0);

    expect(result.rows[1].isValid).toBe(false);
    expect(result.rows[1].errors.some((e) => e.includes('Full name is required'))).toBe(true);
    expect(result.rows[1].errors.some((e) => e.includes('Gender must be'))).toBe(true);
    expect(result.rows[1].errors.some((e) => e.includes('YYYY-MM-DD'))).toBe(true);
  });

  it('generates a complete downloadable CSV template', () => {
    const template = getStudentCsvTemplate();
    expect(template).toContain('full_name,guardian_name,gender,date_of_birth');
    expect(template).toContain('FSc Pre-Medical');
  });
});

describe('ERP Human-Friendly Error Formatter', () => {
  it('translates duplicate key errors into clear guidance', () => {
    const err = new Error('E11000 duplicate key error collection: scott.users index: email_1');
    const result = formatFriendlyError(err);
    expect(result.message).toContain('email address is already associated');
  });

  it('translates code duplicate errors into plain language', () => {
    const err = new Error(
      'E11000 duplicate key error collection: scott.registryrecords index: code_1',
    );
    const result = formatFriendlyError(err);
    expect(result.message).toContain('ID code already exists');
  });

  it('translates network refusal into polite guidance', () => {
    const err = new Error('Failed to fetch: ECONNREFUSED 127.0.0.1:3443');
    const result = formatFriendlyError(err);
    expect(result.message).toContain('Unable to connect to the ERP server');
  });

  it('translates Zod schema validation errors into human-readable field errors', () => {
    const zodError = {
      issues: [
        { code: 'invalid_type', path: ['full_name'], received: 'undefined' },
        { code: 'custom', path: ['date_of_birth'], message: 'regex failed' },
      ],
    };
    const result = formatFriendlyError(zodError);
    expect(result.fieldErrors?.['full_name']).toBe('This field is required.');
    expect(result.fieldErrors?.['date_of_birth']).toContain('valid calendar date');
  });
});
