import type { schedule } from '@/server/scheduling/service';
import type { learningView } from '@/server/learning/service';
import { addDays, clock } from '@/server/scheduling/schema';
export type TeachingWeek = Awaited<ReturnType<typeof schedule>>;
export function teachingDate(date: string) {
  const instant = new Date(`${date}T12:00:00Z`);
  return Number.isFinite(instant.getTime())
    ? new Intl.DateTimeFormat('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      }).format(instant)
    : date;
}
export function TeachingLesson({ row }: { row: TeachingWeek['rows'][number] }) {
  return (
    <article className="teaching-lesson" aria-label={`${row.sectionName}: ${row.subjectName}`}>
      <p className="teaching-lesson-time">
        <span>
          {clock(row.startMinute)}–{clock(row.endMinute)}
        </span>
        <time dateTime={row.date}>{teachingDate(row.date)}</time>
      </p>
      <h3>{row.subjectName}</h3>
      <p className="teaching-section">{row.sectionName}</p>
      <dl className="teaching-lesson-facts">
        <div>
          <dt>Teacher</dt>
          <dd>{row.teacherName}</dd>
        </div>
        <div>
          <dt>Room</dt>
          <dd>{row.roomName ?? 'No room specified'}</dd>
        </div>
      </dl>
    </article>
  );
}
export function DailySchedulePreview({
  rows,
  today,
}: {
  rows: TeachingWeek['rows'];
  today: string;
}) {
  const nextDate = rows.find((row) => row.date >= today)?.date;
  const lessons = rows.filter((row) => row.date === nextDate);
  return (
    <>
      <h3>{nextDate && nextDate !== today ? 'Next published classes' : 'Today’s classes'}</h3>
      {lessons.length ? (
        <>
          <ul className="role-dashboard-activity-list">
            {lessons.slice(0, 2).map((row) => (
              <li key={row._id}>
                <strong>{row.subjectName}</strong>
                <span>
                  <time dateTime={row.date}>{teachingDate(row.date)}</time> ·{' '}
                  {clock(row.startMinute)}–{clock(row.endMinute)}
                </span>
                <span>
                  {row.sectionName} · {row.teacherName} · {row.roomName ?? 'No room specified'}
                </span>
              </li>
            ))}
          </ul>
          {lessons.length > 2 && <p>{lessons.length - 2} more in the timetable.</p>}
        </>
      ) : (
        <p className="daily-empty">No classes are published in this week’s timetable.</p>
      )}
    </>
  );
}

export function TeachingTimetable({
  week,
  start,
  mode,
}: {
  week: TeachingWeek;
  start: string;
  mode: string;
}) {
  return (
    <>
      <p className="teaching-range">
        <time dateTime={week.start}>{week.start}</time> to{' '}
        <time dateTime={week.end}>{week.end}</time> (exclusive) · {week.rows.length} authorized
        lessons.
      </p>
      {week.rows.length === 0 ? (
        <p className="teaching-empty">
          No published lessons in your authorized scope for this week.
        </p>
      ) : mode === 'List' ? (
        <div
          className="table-wrap teaching-schedule-list"
          role="region"
          aria-label="Authorized weekly lessons; scroll horizontally"
          tabIndex={0}
        >
          <table>
            <caption>Authorized weekly lessons</caption>
            <thead>
              <tr>
                <th scope="col">Date/time</th>
                <th scope="col">Section/subject</th>
                <th scope="col">Teacher/room</th>
              </tr>
            </thead>
            <tbody>
              {week.rows.map((row) => (
                <tr key={row._id}>
                  <td>
                    <time dateTime={row.date}>
                      {teachingDate(row.date)}
                      <br />
                      {row.date}
                    </time>
                    <br />
                    {clock(row.startMinute)}–{clock(row.endMinute)}
                  </td>
                  <td>
                    <strong>{row.subjectName}</strong>
                    <br />
                    {row.sectionName}
                  </td>
                  <td>
                    {row.teacherName}
                    <br />
                    {row.roomName ?? 'No room specified'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="teaching-week">
          {Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((date) => {
            const rows = week.rows.filter((row) => row.date === date);
            return (
              <section className={`teaching-day${rows.length ? '' : ' is-empty'}`} key={date}>
                <div className="teaching-day-label">
                  <h3>
                    <time dateTime={date}>{teachingDate(date)}</time>
                  </h3>
                  <span>{date}</span>
                </div>
                <div className="teaching-day-lessons">
                  {rows.length ? (
                    rows.map((row) => <TeachingLesson key={row._id} row={row} />)
                  ) : (
                    <p>No authorized lesson.</p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
export function TeachingRecordSummary({
  widgets,
}: {
  widgets: Awaited<ReturnType<typeof learningView>>['widgets'];
}) {
  const display = (value: string) =>
    new Intl.DateTimeFormat('en-PK', {
      timeZone: 'Asia/Karachi',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value));
  return (
    <aside aria-label="Recorded diary and deadlines" className="teaching-record-summary">
      <h2>Recorded diary and deadlines</h2>
      <dl className="teaching-counts">
        <div>
          <dt>Today’s published entries</dt>
          <dd>{widgets.today}</dd>
        </div>
        <div>
          <dt>Next-day published entries</dt>
          <dd>{widgets.tomorrow}</dd>
        </div>
      </dl>
      <h3>Recorded upcoming deadlines</h3>
      {widgets.deadlines.length ? (
        <ul className="teaching-deadlines">
          {widgets.deadlines.map((item) => (
            <li key={item.id}>
              <strong>{item.title}</strong>
              <time dateTime={item.dueAt}>{display(item.dueAt)} · Asia/Karachi</time>
            </li>
          ))}
        </ul>
      ) : (
        <p>No recorded upcoming deadlines in your authorized audience.</p>
      )}
    </aside>
  );
}

export function DashboardLearningSummary({
  widgets,
}: {
  widgets: Awaited<ReturnType<typeof learningView>>['widgets'];
}) {
  return (
    <>
      <h3>Homework &amp; deadlines</h3>
      {widgets.today > 0 || widgets.tomorrow > 0 ? (
        <p className="role-dashboard-learning-counts">
          <span>
            <strong>{widgets.today}</strong> published today
          </span>
          <span>
            <strong>{widgets.tomorrow}</strong> published tomorrow
          </span>
        </p>
      ) : null}
      {widgets.deadlines.length ? (
        <ul className="role-dashboard-activity-list">
          {widgets.deadlines.map((item) => (
            <li key={item.id}>
              <strong>{item.title}</strong>
              <time dateTime={item.dueAt}>
                {new Intl.DateTimeFormat('en-PK', {
                  timeZone: 'Asia/Karachi',
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }).format(new Date(item.dueAt))}
              </time>
            </li>
          ))}
        </ul>
      ) : (
        <p className="daily-empty">No upcoming deadlines in your records.</p>
      )}
    </>
  );
}
