import type { ReactNode } from 'react';
import Link from 'next/link';
import type { sessionView } from '@/server/identity/auth';
import { SessionNavigation } from './workspace-navigation';
import { FirstLoginPasswordBanner } from './first-login-banner';
export function WorkspaceShell({
  me,
  title,
  eyebrow = 'PRIVATE COLLEGE WORKSPACE',
  guide,
  principalDashboard = false,
  roleDashboard = false,
  children,
}: {
  me: Awaited<ReturnType<typeof sessionView>>;
  title: string;
  eyebrow?: string;
  guide?: string;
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
            <div className="workspace-topbar">
              <nav className="breadcrumbs no-print" aria-label="Workspace breadcrumb">
                <Link href="/dashboard">College workspace</Link>
                <span aria-hidden="true">/</span>
                <span aria-current="page">{title}</span>
              </nav>
              <div className="workspace-role" role="group" aria-label="Current assigned roles">
                {me.roles.join(' · ')}
              </div>
            </div>
            <p className="eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            {guide && <p className="workspace-guide">{guide}</p>}
          </div>
        )}
        <div className="workspace-body">{children}</div>
      </section>
    </div>
  );
}
