import { expect, it } from 'vitest';
import * as policy from '@/server/identity/policy';
import { learningScenarioDay, installLearningScenarioClock } from '../learning-scenario-clock';
const realDate = Date,
  realNow = Date.now,
  authorize = policy.authorize,
  actor = policy.actor;
const clock = installLearningScenarioClock();
it('anchors the synthetic Karachi civil day without freezing auth, session or TTL time', () => {
  const before = realNow();
  expect(policy.localDate()).toBe(learningScenarioDay);
  expect(Date).toBe(realDate);
  expect(Date.now).toBe(realNow);
  expect(new Date().getTime()).toBeGreaterThanOrEqual(before);
  expect(policy.authorize).toBe(authorize);
  expect(policy.actor).toBe(actor);
});
it('moves only the test civil-day dependency for inclusive and expired boundary cases', () => {
  clock.at('2026-10-26');
  expect(policy.localDate()).toBe('2026-10-26');
  clock.at('2026-10-27');
  expect(policy.localDate()).toBe('2026-10-27');
  expect(Date.now).toBe(realNow);
  expect(() => clock.at('not-a-day')).toThrow('INVALID_SYNTHETIC_CIVIL_DAY');
});
