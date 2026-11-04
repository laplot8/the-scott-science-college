import type { studentResults } from '@/server/assessments/service';
import { points } from '@/server/assessments/schema';
type Results = Awaited<ReturnType<typeof studentResults>>;
// Presentation only: display server-provided marks, states and summaries without deriving grades.
export function StudentResults({ results: r }: { results: Results }) {
  return (
    <>
      <div className="student-result-summary">
        <p>
          Scored: {r.summary.recorded} · Not recorded: {r.summary.notRecorded} · Absent:{' '}
          {r.summary.absent} · Exempt: {r.summary.exempt}
        </p>
        <p>
          Current published total {points(r.summary.totalUnits)} / assessed maximum{' '}
          {points(r.summary.assessedMaximumUnits)}.{' '}
          {r.summary.percentageBasisPoints === null
            ? 'Percentage and grade await a configured scheme and complete source records.'
            : `${points(r.summary.percentageBasisPoints)}% · ${r.summary.grade}`}
        </p>
        <p>
          A recorded zero is a score. “Not recorded” means no score has been recorded in that
          publication; Absent and Exempt are separate recorded states.
        </p>
      </div>
      {!r.rows.length && <p className="student-empty">No published results match these filters.</p>}
      <div
        className="table-wrap student-result-region"
        role="region"
        aria-label="Own published results"
        tabIndex={0}
      >
        <table className="registry-table student-result-table" role="table">
          <caption>Own published results</caption>
          <thead role="rowgroup">
            <tr role="row">
              {[
                'Assessment / date',
                'State',
                'Points',
                'Grade',
                'Teacher remark',
                'Publication',
              ].map((label) => (
                <th scope="col" role="columnheader" key={label}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {r.rows.map((row) => (
              <tr role="row" key={row.publicationId}>
                <td role="cell">
                  <span className="student-cell-label" aria-hidden="true">
                    Assessment / date
                  </span>
                  <strong>{row.title}</strong>
                  <br />
                  {row.subjectName} · {row.termName}
                  <br />
                  <time dateTime={row.date}>{row.date}</time>
                </td>
                <td role="cell">
                  <span className="student-cell-label" aria-hidden="true">
                    State
                  </span>
                  <strong>{row.status === 'NotRecorded' ? 'Not recorded' : row.status}</strong>
                </td>
                <td role="cell">
                  <span className="student-cell-label" aria-hidden="true">
                    Points
                  </span>
                  {row.scoreUnits === null ? 'Not assessed' : points(row.scoreUnits)} /{' '}
                  {points(row.maximumUnits)}
                </td>
                <td role="cell">
                  <span className="student-cell-label" aria-hidden="true">
                    Grade
                  </span>
                  {row.grade ?? 'Grade pending'}
                  {row.percentageBasisPoints !== null
                    ? ` · ${points(row.percentageBasisPoints)}%`
                    : ''}
                  <br />
                  {row.grading
                    ? `${row.grading.name} v${row.grading.version} (synthetic)`
                    : 'No configured grading version'}
                </td>
                <td role="cell">
                  <span className="student-cell-label" aria-hidden="true">
                    Teacher remark
                  </span>
                  {row.remark || 'No recorded remark'}
                </td>
                <td role="cell">
                  <span className="student-cell-label" aria-hidden="true">
                    Publication
                  </span>
                  v{row.publicationNumber}
                  <br />
                  <a
                    href={`/api/assessments/${row.assessmentId}/sheet?publicationId=${row.publicationId}`}
                  >
                    Download own result sheet
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
