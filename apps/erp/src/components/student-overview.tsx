'use client';
import type { learningView } from '@/server/learning/service';
import { useDomainView } from './use-domain-view';
import { TeachingLesson, TeachingRecordSummary, type TeachingWeek } from './teaching-presentation';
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
      <h2>My published academic information</h2>
      <p>
        Schedule from {today} · Asia/Karachi. These current sources are separate from the overview
        date filters below.
      </p>
      <div className="student-source-grid">
        {canSchedule && (
          <section className="student-source-panel" aria-label="My published schedule">
            <h3>Classes in the returned schedule</h3>
            {schedule.loading ? (
              <p role="status">Loading my published schedule…</p>
            ) : schedule.error ? (
              <div role="alert">
                <p>{schedule.error}</p>
                <button onClick={schedule.reload}>Retry my schedule</button>
              </div>
            ) : schedule.data ? (
              <>
                {schedule.data.rows.length ? (
                  schedule.data.rows
                    .slice(0, 2)
                    .map((row) => <TeachingLesson key={row._id} row={row} />)
                ) : (
                  <p>No published lessons in this authorized schedule.</p>
                )}
                {schedule.data.rows.length > 2 && (
                  <p>First two returned lessons shown. View timetable for the full schedule.</p>
                )}
              </>
            ) : null}
          </section>
        )}
        {canLearning && (
          <section className="student-source-panel" aria-label="My published homework and diary">
            {learning.loading ? (
              <p role="status">Loading my published homework and diary…</p>
            ) : learning.error ? (
              <div role="alert">
                <p>{learning.error}</p>
                <button onClick={learning.reload}>Retry my learning summary</button>
              </div>
            ) : ownLearning ? (
              <>
                <TeachingRecordSummary widgets={ownLearning.widgets} />
                <h3>My submission statuses</h3>
                {ownSubmissions.length ? (
                  <ul>
                    {ownSubmissions.slice(0, 4).map((s) => (
                      <li key={s._id}>
                        {ownLearning.items.find((i) => i._id === s.itemId)?.title ??
                          'Recorded assignment'}{' '}
                        — {s.state}
                        {s.state === 'Draft' ? ' (not submitted)' : ''}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    No own submissions in the returned learning records. Open homework to review
                    each published assignment.
                  </p>
                )}
                {ownSubmissions.length > 4 && (
                  <p>
                    First four own submission statuses shown. Open homework for all records and
                    remaining pages.
                  </p>
                )}
                <p>
                  Summary of the returned learning page only. Open homework for all pages,
                  instructions, attachments and feedback.
                </p>
              </>
            ) : (
              <p>No Student learning profile was returned by this source.</p>
            )}
          </section>
        )}
      </div>
    </section>
  );
}
