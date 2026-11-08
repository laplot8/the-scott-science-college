'use client';
import type { learningView } from '@/server/learning/service';
import { useDomainView } from './use-domain-view';
import {
  DailySchedulePreview,
  DashboardLearningSummary,
  type TeachingWeek,
} from './teaching-presentation';
export function StudentOverview({
  today,
  userId,
  canSchedule,
  canLearning,
}: {
  today: string;
  userId: string;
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
  const ownLearning = learning.data?.studentId ? learning.data : null;
  const ownSubmissions = ownLearning?.submissions.filter((s) => s.ownerId === userId) ?? [];
  return (
    <section className="student-daily-context" aria-label="My authorized daily sources">
      <h2>My academics</h2>

      <div className="student-source-grid">
        {canSchedule && (
          <section className="student-source-panel" aria-label="My published schedule">
            {(schedule.loading || schedule.error) && <h3>Classes</h3>}
            {schedule.loading ? (
              <p role="status">Loading my published schedule…</p>
            ) : schedule.error ? (
              <div role="alert">
                <p>{schedule.error}</p>
                <button onClick={schedule.reload}>Retry my schedule</button>
              </div>
            ) : schedule.data ? (
              <DailySchedulePreview rows={schedule.data.rows} today={today} />
            ) : null}
          </section>
        )}
        {canLearning && (
          <section className="student-source-panel" aria-label="My published homework and diary">
            {(learning.loading || learning.error) && <h3>Homework &amp; deadlines</h3>}
            {learning.loading ? (
              <p role="status">Loading my published homework and diary…</p>
            ) : learning.error ? (
              <div role="alert">
                <p>{learning.error}</p>
                <button onClick={learning.reload}>Retry my learning summary</button>
              </div>
            ) : ownLearning ? (
              <>
                <DashboardLearningSummary widgets={ownLearning.widgets} />
                {ownSubmissions.length > 0 && (
                  <details className="daily-source">
                    <summary>My submission statuses</summary>
                    <ul className="role-dashboard-activity-list">
                      {ownSubmissions.slice(0, 4).map((s) => (
                        <li key={s._id}>
                          {ownLearning.items.find((i) => i._id === s.itemId)?.title ??
                            'Recorded assignment'}{' '}
                          — {s.state}
                          {s.state === 'Draft' ? ' (not submitted)' : ''}
                        </li>
                      ))}
                    </ul>
                    {ownSubmissions.length > 4 && (
                      <p>First four shown. Open Homework for all submissions.</p>
                    )}
                  </details>
                )}
              </>
            ) : (
              <>
                <h3>Homework &amp; deadlines</h3>
                <p>No learning summary is available for your profile.</p>
              </>
            )}
          </section>
        )}
      </div>
    </section>
  );
}
