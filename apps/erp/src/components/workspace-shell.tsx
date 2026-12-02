import type { ReactNode } from 'react';
import Link from 'next/link';
import type { sessionView } from '@/server/identity/auth';
import { SessionNavigation } from './workspace-navigation';
import { FirstLoginPasswordBanner } from './first-login-banner';
export function WorkspaceShell({
  me,
  title,
  guide,
  home = false,
  principalDashboard = false,
  roleDashboard = false,
  children,
}: {
  me: Awaited<ReturnType<typeof sessionView>>;
  title: string;
  guide?: string;
  home?: boolean;
  principalDashboard?: boolean;
  roleDashboard?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={
        principalDashboard
          ? 'workspace-layout workspace-layout--principal'
          : roleDashboard
            ? 'workspace-layout workspace-layout--role-dashboard'
            : 'workspace-layout'
      }
    >
      <SessionNavigation me={me} />
      <section className="workspace-content panel wide">
        <FirstLoginPasswordBanner mustChangePassword={me.mustChangePassword} />
        {!principalDashboard && !roleDashboard && (
          <div className="workspace-heading">
            {!home && !me.needsMfa && (
              <nav className="breadcrumbs no-print" aria-label="Workspace breadcrumb">
                <Link href="/dashboard">Home</Link>
              </nav>
            )}
            <h1>{title}</h1>
            {guide && <p className="workspace-guide">{guide}</p>}
          </div>
        )}
        <div className="workspace-body">{children}</div>
      </section>
    </div>
  );
}
