import type { attendanceView } from '@/server/attendance/service';
import { statusCounts, type Status } from '@/server/attendance/schema';

type Records = Pick<
  Awaited<ReturnType<typeof attendanceView>>,
  'lessons' | 'sessions' | 'studentRows'
>;

export function attendanceSelection(
  { lessons, sessions, studentRows }: Records,
  date: string,
  section: string,
) {
  const lessonsById = new Map(lessons.map((lesson) => [lesson.id, lesson]));
  const sessionsById = new Map(sessions.map((session) => [session._id, session]));
  const rows = Array.from(new Map(studentRows.map((row) => [row._id, row])).values()).map((row) => {
    const session = sessionsById.get(row.sessionId);
    const lesson = session && lessonsById.get(session.occurrenceId);
    return { row, session, lesson };
  });
  const sections = new Map<string, string>();
  for (const { session, lesson } of rows) {
    if (session && lesson && (!date || session.date === date))
      sections.set(session.sectionId, lesson.section);
  }
  const visible = rows.filter(
    ({ session }) =>
      (!date || session?.date === date) && (!section || session?.sectionId === section),
  );
  const latestDate = rows.reduce(
    (latest, { session }) => (session && session.date > latest ? session.date : latest),
    '',
  );
  return { sections, visible, latestDate, counts: statusCounts(visible.map(({ row }) => row)) };
}

const categories = [
  { key: 'present', status: 'Present', label: 'Present' },
  { key: 'absent', status: 'Absent', label: 'Absent' },
  { key: 'leave', status: 'Leave', label: 'Leave' },
  { key: 'notRecorded', status: 'NotRecorded', label: 'Not recorded' },
] as const;

export function AttendanceBadge({ status }: { status: Status }) {
  return (
    <span className="academic-status" data-attendance={status}>
      {status === 'NotRecorded' ? 'Not recorded' : status}
    </span>
  );
}

export function AttendanceSummary({ counts }: { counts: ReturnType<typeof statusCounts> }) {
  if (counts.total === 0) return null;
  return (
    <div className="attendance-overview">
      <p>
        {counts.total} {counts.total === 1 ? 'period entry' : 'period entries'} in this view. A
        student can appear in more than one lesson.
      </p>
      <dl aria-label="Attendance status counts">
        {categories.map(({ key, label, status }) => (
          <div key={key} data-attendance={status}>
            <dt>{label}</dt>
            <dd>{counts[key]}</dd>
          </div>
        ))}
      </dl>
      <div className="attendance-distribution" aria-hidden="true">
        {categories.map(
          ({ key, status }) =>
            counts[key] > 0 && (
              <span key={key} data-attendance={status} style={{ flexGrow: counts[key] }} />
            ),
        )}
      </div>
    </div>
  );
}
