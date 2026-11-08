'use client';
import type { learningView } from '@/server/learning/service';
import { useDomainView } from './use-domain-view';
import {
  DailySchedulePreview,
  DashboardLearningSummary,
  type TeachingWeek,
} from './teaching-presentation';
export function TeacherOverview({
  today,
  canSchedule,
  canLearning,
}: {
  today: string;
  canSchedule: boolean;
  canLearning: boolean;
}) {
  const schedule = useDomainView<TeachingWeek>(
    'scheduling',
    `week?${new URLSearchParams({ start: today })}`,
    canSchedule,
  );
  const learning = useDomainView<Awaited<ReturnType<typeof learningView>>>(
    'learning',
    'view',
    canLearning,
  );
  if (!canSchedule && !canLearning) return null;
  return (
    <section className="teacher-source-overview" aria-label="Authorized teaching sources">
      <h2>Teaching activity</h2>
      <div className="teacher-source-grid">
        {canSchedule && (
          <section className="teacher-source-panel" aria-label="Authorized published schedule">
            {(schedule.loading || schedule.error) && <h3>Classes</h3>}
            {schedule.loading ? (
              <p role="status">Loading authorized teaching context…</p>
            ) : schedule.error ? (
              <div className="teaching-state" role="alert">
                <p>{schedule.error}</p>
                <button type="button" onClick={schedule.reload}>
                  Retry teaching schedule
                </button>
              </div>
            ) : schedule.data ? (
              <DailySchedulePreview rows={schedule.data.rows} today={today} />
            ) : null}
          </section>
        )}
        {canLearning && (
          <section className="teacher-source-panel" aria-label="Authorized learning summary">
            {(learning.loading || learning.error) && <h3>Homework &amp; deadlines</h3>}
            {learning.loading ? (
              <p role="status">Loading recorded diary and deadlines…</p>
            ) : learning.error ? (
              <div className="teaching-state" role="alert">
                <p>{learning.error}</p>
                <button type="button" onClick={learning.reload}>
                  Retry recorded academic summary
                </button>
              </div>
            ) : learning.data ? (
              <DashboardLearningSummary widgets={learning.data.widgets} />
            ) : null}
          </section>
        )}
      </div>
    </section>
  );
}
