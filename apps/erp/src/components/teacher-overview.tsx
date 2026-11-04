'use client';
import Link from 'next/link';
import type { learningView } from '@/server/learning/service';
import { useDomainView } from './use-domain-view';
import { TeachingLesson, TeachingRecordSummary, type TeachingWeek } from './teaching-presentation';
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
      <div className="teaching-section-heading">
        <div>
          <p className="eyebrow">DAILY TEACHING</p>
          <h2>Published teaching context</h2>
          <p>
            Schedule from {today} · Asia/Karachi. These current sources are separate from the
            overview filters below.
          </p>
        </div>
      </div>
      <div className="teacher-source-grid">
        {canSchedule && (
          <section className="teacher-source-panel" aria-label="Authorized published schedule">
            <h3>Classes in the returned schedule</h3>
            <Link className="teaching-source-link" href="/timetable">
              View timetable
            </Link>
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
              <>
                {schedule.data.rows.length ? (
                  <div className="teacher-context-lessons">
                    {schedule.data.rows.slice(0, 4).map((row) => (
                      <TeachingLesson key={row._id} row={row} />
                    ))}
                  </div>
                ) : (
                  <p>No published lessons in this authorized schedule.</p>
                )}
                {schedule.data.rows.length > 4 && <p>Showing the first four returned lessons.</p>}
              </>
            ) : null}
          </section>
        )}
        {canLearning && (
          <section className="teacher-source-panel" aria-label="Authorized learning summary">
            <Link className="teaching-source-link" href="/learning">
              View diary and homework
            </Link>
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
              <TeachingRecordSummary widgets={learning.data.widgets} />
            ) : null}
          </section>
        )}
      </div>
    </section>
  );
}
