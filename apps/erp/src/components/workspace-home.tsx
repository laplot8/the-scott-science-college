import Link from 'next/link';
import type { sessionView } from '@/server/identity/auth';
import { WorkspaceIcon } from './workspace-icon';
import { workspaceLinks } from './workspace-links';

export function WorkspaceHome({ me }: { me: Awaited<ReturnType<typeof sessionView>> }) {
  const { daily } = workspaceLinks(me);
  return (
    <div className="workspace-home">
      {daily.length > 0 && (
        <section aria-labelledby="daily-tasks">
          <h2 id="daily-tasks">What would you like to do?</h2>
          <ul className="home-task-grid">
            {daily.map(({ href, label }) => (
              <li key={href}>
                <Link href={href}>
                  <span className="home-task-icon">
                    <WorkspaceIcon href={href} />
                  </span>
                  <strong>{label}</strong>
                  <span aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Link className="home-overview-link" href="/dashboard?overview=1" prefetch={false}>
        View activity & follow-up
      </Link>
    </div>
  );
}
