import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import {
  pointsSchema,
  markInput,
  schemeInput,
  grade,
  type GradeScheme,
} from '@/server/assessments/schema';
it('preserves genuine zero and exact two-place point units', () => {
  expect(pointsSchema.parse('0')).toBe(0);
  expect(pointsSchema.parse('10.25')).toBe(1025);
  for (const s of ['-1', '1.234', 'NaN', 'Infinity', '10001'])
    expect(pointsSchema.safeParse(s).success).toBe(false);
});
it('missing, absent and exempt are not scored zero', () => {
  for (const status of ['NotRecorded', 'Absent', 'Exempt']) {
    expect(markInput.safeParse({ studentId: randomUUID(), status }).success).toBe(true);
    expect(markInput.safeParse({ studentId: randomUUID(), status, score: '0' }).success).toBe(
      false,
    );
  }
  expect(markInput.safeParse({ studentId: randomUUID(), status: 'Scored' }).success).toBe(false);
});
it('requires ordered explicit synthetic bands and immutable reproducible rounding', () => {
  const v = schemeInput.parse({
    name: 'Synthetic Unit Scheme',
    syntheticOnly: true,
    bands: [
      { label: 'PASS', minimumBasisPoints: 5000 },
      { label: 'REVIEW', minimumBasisPoints: 0 },
    ],
    reason: 'Synthetic exact grading',
  });
  expect(
    schemeInput.safeParse({ ...v, bands: [{ label: 'PASS', minimumBasisPoints: 6000 }] }).success,
  ).toBe(false);
  const scheme = {
    ...v,
    _id: randomUUID(),
    schoolId: 'scott-local-demo',
    version: 1,
    createdAt: new Date(),
    createdBy: randomUUID(),
    rounding: 'HalfUpToBasisPoint',
  } as GradeScheme;
  expect(grade(1, 3, scheme)).toEqual({ percentageBasisPoints: 3333, grade: 'REVIEW' });
  expect(grade(0, 100, scheme).grade).toBe('REVIEW');
  expect(grade(50, 100)).toEqual({ percentageBasisPoints: null, grade: null });
  expect(() => grade(101, 100, scheme)).toThrow();
});
