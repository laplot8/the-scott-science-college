import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('@/server/config', () => ({ config: vi.fn() }));
vi.mock('@/server/db', () => ({ database: vi.fn() }));
vi.mock('../fixtures', () => ({ guardTestDatabase: vi.fn() }));
import { config } from '@/server/config';
import { database } from '@/server/db';
import { guardTestDatabase } from '../fixtures';
import { browserLearningDates, browserLearningFixture } from '../browser-learning-fixture';
import type { Context } from '@/server/identity/types';
beforeEach(() => vi.clearAllMocks());
it('retains the inclusive historical seven-day boundary for browser prerequisites', () => {
  expect(browserLearningDates('2026-10-26', '2026-01-01', '2027-01-01').day).toBe('2026-10-19');
});
it('uses a fresh civil day after the source ages out without changing the edit policy', () => {
  expect(browserLearningDates('2026-10-27', '2026-01-01', '2027-01-01')).toEqual({
    day: '2026-10-27',
    end: '2026-10-28',
    publish: '2026-10-27T00:00',
    due: '2026-10-29T18:00',
  });
});
it('never selects a future historical source when the current day is earlier', () => {
  expect(browserLearningDates('2026-10-01', '2026-01-01', '2027-01-01').day).toBe('2026-10-01');
});
it('fails closed at the retained academic calendar boundary instead of widening it', () => {
  expect(() => browserLearningDates('2027-01-01', '2026-01-01', '2027-01-01')).toThrow(
    'SYNTHETIC_BROWSER_CALENDAR_ROLLOVER_REQUIRED',
  );
});

it.each([
  ['DEMO', 'scott_erp_demo'],
  ['LOCAL_TEST', 'scott_visual_demo'],
  ['LOCAL_TEST', 'scott_erp_test_identity'],
] as const)('refuses %s/%s before opening a fixture database', async (mode, name) => {
  // Only these fields are read before the exact E2E guard rejects this target.
  vi.mocked(config).mockReturnValue({ ERP_MODE: mode, ERP_DATABASE_NAME: name } as ReturnType<
    typeof config
  >);
  await expect(
    browserLearningFixture({} as Context, {
      yearId: 'unused',
      assignmentB: 'unused',
      period2: 'unused',
      roomId: 'unused',
      lessonId: 'unused',
      prefix: 'SYNTHETIC',
    }),
  ).rejects.toThrow('E2E_ONLY');
  expect(guardTestDatabase).toHaveBeenCalledOnce();
  expect(database).not.toHaveBeenCalled();
});
