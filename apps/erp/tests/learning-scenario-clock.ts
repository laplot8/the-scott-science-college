import { afterEach, beforeEach, vi } from 'vitest';
import * as policy from '@/server/identity/policy';

// The retained synthetic timetable is 19 October 2026 in Asia/Karachi.
// Mock only the exported civil-day dependency used by learning/AI services.
// Date, Date.now, session expiry, TOTP, MongoDB TTL and authorization are real.
export const learningScenarioDay = '2026-10-20';
export function installLearningScenarioClock() {
  let restore: (() => void) | undefined;
  function at(day: string) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      new Date(`${day}T12:00:00Z`).toISOString().slice(0, 10) !== day
    )
      throw Error('INVALID_SYNTHETIC_CIVIL_DAY');
    restore?.();
    const spy = vi.spyOn(policy, 'localDate').mockReturnValue(day);
    restore = () => spy.mockRestore();
  }
  beforeEach(() => at(learningScenarioDay));
  afterEach(() => restore?.());
  return { at };
}
