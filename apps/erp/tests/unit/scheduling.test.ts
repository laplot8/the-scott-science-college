import { expect, it } from 'vitest';
import { addDays, minutes, clock, lessonSchema, type Occurrence } from '@/server/scheduling/schema';
import { assertNoCollisions } from '@/server/scheduling/service';
it('school clock times are exact integer minutes without host timezone conversion', () => {
  expect(minutes('08:05')).toBe(485);
  expect(clock(485)).toBe('08:05');
  expect(() => minutes('24:00')).toThrow();
  expect(() => minutes('08:60')).toThrow();
});
it('local date arithmetic crosses month/year/leap boundaries without clock shifts', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(addDays('2026-10-19', 7)).toBe('2026-10-26');
});
it('adjacent lesson intervals are permitted and simultaneous teacher/section/room collisions are rejected', () => {
  const a = {
    date: '2026-10-19',
    startMinute: 480,
    endMinute: 540,
    teacherId: 'a',
    sectionId: 'a',
    roomId: 'a',
  } as Occurrence;
  const b = { ...a, startMinute: 540, endMinute: 600 };
  expect(() => assertNoCollisions([a, b])).not.toThrow();
  for (const key of ['teacherId', 'sectionId', 'roomId'] as const) {
    const row = { ...a, teacherId: 'b', sectionId: 'b', roomId: 'b', [key]: a[key] };
    expect(() => assertNoCollisions([a, row])).toThrow('simultaneous');
  }
});
it('malformed lesson references and instants in place of local dates are refused', () => {
  expect(
    lessonSchema.safeParse({
      slotId: 'bad',
      assignmentId: 'bad',
      date: '2026-10-19T00:00:00Z',
      periodId: 'bad',
    }).success,
  ).toBe(false);
});
