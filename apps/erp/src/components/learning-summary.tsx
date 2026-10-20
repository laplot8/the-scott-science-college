'use client';
import Link from 'next/link';
import type { learningView } from '@/server/learning/service';
import { useDomainView } from './use-domain-view';
export function LearningSummary() {
  const view = useDomainView<Awaited<ReturnType<typeof learningView>>>('learning', 'view');
  if (view.loading) return <p role="status">Loading recorded diary and deadlines…</p>;
  if (view.error)
    return (
      <section>
        <p role="alert">{view.error}</p>
        <button onClick={view.reload}>Retry recorded academic summary</button>
      </section>
    );
  const d = view.data;
  if (!d) return null;
  return (
    <section>
      <h2>Recorded diary and deadlines</h2>
      <p>
        Today: {d.widgets.today} · Next day: {d.widgets.tomorrow} published entries.
      </p>
      {d.widgets.deadlines.length ? (
        <ul>
          {d.widgets.deadlines.map((i) => (
            <li key={i.id}>
              {i.title} ·{' '}
              {new Intl.DateTimeFormat('en-PK', {
                timeZone: 'Asia/Karachi',
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(new Date(i.dueAt))}
            </li>
          ))}
        </ul>
      ) : (
        <p>No recorded upcoming deadlines in your authorized audience.</p>
      )}
      <Link href="/learning">Open subject diary and homework</Link>
    </section>
  );
}
