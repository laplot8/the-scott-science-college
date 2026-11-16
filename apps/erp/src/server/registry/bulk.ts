import 'server-only';
import { randomBytes, randomUUID } from 'node:crypto';
import { SCHOOL, type Context, type User, type RoleAssignment } from '../identity/types';
import { hashPassword, encrypt } from '../identity/crypto';
import { write, change, type Store, type Tx } from './store';
import type { RegistryRecord } from './schema';

export interface RawCsvStudentRow {
  full_name?: string;
  guardian_name?: string;
  gender?: string;
  date_of_birth?: string;
  program?: string;
  grade?: string;
  section?: string;
  shift?: string;
  personal_email?: string;
  contact_phone?: string;
  address?: string;
}

export interface ValidatedStudentRow {
  rowIndex: number;
  fullName: string;
  guardianName: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  program: string;
  grade: string;
  section: string;
  shift: string;
  personalEmail?: string;
  contactPhone?: string;
  address?: string;
  isValid: boolean;
  errors: string[];
}

export interface GeneratedStudentCredential {
  rollNumber: string;
  fullName: string;
  email: string;
  temporaryPassword: string;
  program: string;
  section: string;
}

/**
 * Parses CSV text handling quotes and various line endings
 */
export function parseCsv(text: string): Record<string, string>[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]).map((h) =>
    h
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^_+|_+$/g, ''),
  );

  const results: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const row: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = values[j] !== undefined ? values[j].trim() : '';
    }
    results.push(row);
  }

  return results;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

/**
 * Validates array of raw parsed rows
 */
export function validateStudentRows(rows: Record<string, string | undefined>[]): {
  total: number;
  validCount: number;
  invalidCount: number;
  rows: ValidatedStudentRow[];
} {
  const validated: ValidatedStudentRow[] = [];

  rows.forEach((row, idx) => {
    const errors: string[] = [];

    const fullName = row.full_name || row.name || row.student_name || '';
    if (!fullName || fullName.length < 3 || fullName.length > 100) {
      errors.push('Full name is required (3–100 characters).');
    }

    const guardianName = row.guardian_name || row.father_name || '';
    if (!guardianName || guardianName.length < 3 || guardianName.length > 100) {
      errors.push('Guardian / Father name is required (3–100 characters).');
    }

    let gender: 'Male' | 'Female' | 'Other' = 'Male';
    const rawGender = (row.gender || 'male').toLowerCase();
    if (rawGender.startsWith('m')) gender = 'Male';
    else if (rawGender.startsWith('f')) gender = 'Female';
    else if (rawGender.startsWith('o')) gender = 'Other';
    else errors.push("Gender must be 'Male', 'Female', or 'Other'.");

    const dob = row.date_of_birth || row.dob || '';
    if (!/^20\d\d-\d\d-\d\d$|^19\d\d-\d\d-\d\d$/.test(dob)) {
      errors.push('Date of birth must follow YYYY-MM-DD format.');
    }

    const program = row.program || 'FSc Pre-Medical';
    const grade = row.grade || '11th Grade';
    const section = row.section || 'Section A';
    const shift = row.shift || 'Morning';

    const personalEmail = row.personal_email || row.email || undefined;
    if (personalEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(personalEmail)) {
      errors.push('Personal email format is invalid.');
    }

    const contactPhone = row.contact_phone || row.phone || undefined;
    const address = row.address || undefined;

    validated.push({
      rowIndex: idx + 1,
      fullName,
      guardianName,
      gender,
      dob,
      program,
      grade,
      section,
      shift,
      personalEmail,
      contactPhone,
      address,
      isValid: errors.length === 0,
      errors,
    });
  });

  const validCount = validated.filter((r) => r.isValid).length;
  return {
    total: validated.length,
    validCount,
    invalidCount: validated.length - validCount,
    rows: validated,
  };
}

/**
 * Generates an atomic sequential student roll number
 */
export async function getNextStudentRoll(db: Store, year: number, tx?: Tx): Promise<string> {
  const counter = await db
    .collection('sequenceCounters')
    .findOneAndUpdate(
      { _id: `student_roll_${year}` as unknown as undefined },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after', session: tx },
    );

  const seq = (counter as { seq?: number } | null)?.seq ?? 1;
  return `STU-${year}-${String(seq).padStart(4, '0')}`;
}

/**
 * Commits approved valid student rows in bulk
 */
export async function commitBulkStudentImport(
  context: Context,
  validRows: ValidatedStudentRow[],
  idempotencyKey: string,
) {
  return write(
    context,
    'registry.manage',
    idempotencyKey,
    { operation: 'bulk-student-import', count: validRows.length },
    async (db, tx, by) => {
      const year = new Date().getFullYear();
      const generatedCredentials: GeneratedStudentCredential[] = [];

      for (const row of validRows) {
        if (!row.isValid) continue;

        const rollNumber = await getNextStudentRoll(db, year, tx);
        const tempPassword = `Scott-${year}-${randomBytes(3).toString('hex').toUpperCase()}`;
        const hashedPassword = await hashPassword(tempPassword);

        // Account username/email
        const usernameEmail = `${rollNumber.toLowerCase()}@scott.edu.pk`;

        const userId = randomUUID();
        const now = new Date();

        // 1. Create User
        const userDoc: User = {
          _id: userId,
          schoolId: SCHOOL,
          email: usernameEmail,
          displayName: row.fullName,
          passwordHash: hashedPassword,
          enabled: true,
          credentialVersion: 1,
          authorizationVersion: 1,
          fence: 0,
          createdAt: now,
          failedLogins: 0,
          mustChangePassword: true,
        };
        await db.collection<User>('users').insertOne(userDoc, { session: tx });

        // 2. Assign Student Role
        const roleDoc: RoleAssignment = {
          _id: randomUUID(),
          schoolId: SCHOOL,
          userId,
          roleId: 'Student',
          grants: [
            { action: 'schedule.read', scope: 'own', fields: ['basic'] },
            { action: 'attendance.read', scope: 'own', fields: ['basic'] },
            { action: 'assessment.read', scope: 'own', fields: ['basic'] },
            { action: 'learning.read', scope: 'own', fields: ['basic'] },
            { action: 'learning.submit', scope: 'own', fields: ['basic'] },
            { action: 'profile.read', scope: 'own', fields: ['basic'] },
            { action: 'notice.read', scope: 'school', fields: ['basic'] },
          ],
          enabled: true,
          validFrom: now,
          validUntil: new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000 * 2), // 2 years
        };
        await db.collection<RoleAssignment>('roleAssignments').insertOne(roleDoc, { session: tx });

        // 3. Create Registry Record for Student
        const recordId = randomUUID();
        const recordDoc: RegistryRecord = {
          _id: recordId,
          schoolId: SCHOOL,
          data: {
            kind: 'Student',
            code: rollNumber,
            name: row.fullName,
            source: 'SystemImport',
            userId,
          },
          active: true,
          version: 1,
          createdAt: now,
          updatedAt: now,
        };
        await db
          .collection<RegistryRecord>('registryRecords')
          .insertOne(recordDoc, { session: tx });
        await change(db, tx, by, recordId, 'Bulk student ingestion', null, recordDoc);

        // 4. Queue Welcome Email
        const emailTarget = row.personalEmail || usernameEmail;
        const emailPayload = {
          email: emailTarget,
          displayName: row.fullName,
          rollNumber,
          temporaryPassword: tempPassword,
        };

        await db.collection('outboxEvents').insertOne(
          {
            id: randomUUID(),
            schoolId: SCHOOL,
            kind: 'welcome-account',
            payloadEncrypted: encrypt(JSON.stringify(emailPayload)),
            state: 'Pending',
            attempt: 0,
            nextAttemptAt: now,
            createdAt: now,
          },
          { session: tx },
        );

        generatedCredentials.push({
          rollNumber,
          fullName: row.fullName,
          email: usernameEmail,
          temporaryPassword: tempPassword,
          program: row.program,
          section: row.section,
        });
      }

      return {
        id: randomUUID(),
        version: 1,
        importedCount: generatedCredentials.length,
        credentials: generatedCredentials,
      };
    },
  );
}

/**
 * Standard CSV Template for download
 */
export function getStudentCsvTemplate(): string {
  const headers = [
    'full_name',
    'guardian_name',
    'gender',
    'date_of_birth',
    'program',
    'grade',
    'section',
    'shift',
    'personal_email',
    'contact_phone',
    'address',
  ];

  const examples = [
    [
      'Muhammad Ali Khan',
      'Tariq Mehmood Khan',
      'Male',
      '2008-04-15',
      'FSc Pre-Medical',
      '11th Grade',
      'Section A',
      'Morning',
      'ali.khan@example.test',
      '0300-1234567',
      'Lahore, Pakistan',
    ],
    [
      'Fatima Zahra',
      'Zahid Hussain',
      'Female',
      '2008-08-20',
      'FSc Pre-Engineering',
      '11th Grade',
      'Section B',
      'Morning',
      'fatima.z@example.test',
      '0321-9876543',
      'Lahore, Pakistan',
    ],
  ];

  return [headers.join(','), ...examples.map((row) => row.map((val) => `"${val}"`).join(','))].join(
    '\n',
  );
}
