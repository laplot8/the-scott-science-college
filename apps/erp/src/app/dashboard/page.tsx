import { WorkspaceHome } from '@/components/workspace-home';
import { WorkspaceSkeleton } from '@/components/workspace-skeleton';
import { WorkspaceShell } from '@/components/workspace-shell';
import { pageSession } from '@/server/identity/page-guard';
import { Suspense } from 'react';
import { DashboardWorkspace } from '@/components/dashboard-workspace';
import { localDate } from '@/server/identity/policy';
import { cookies } from 'next/headers';
import { ZodError } from 'zod';
import { contextFromToken } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import { AppError, logEvent, requestId } from '@/server/http';
import { PrincipalWorkspace } from '@/components/principal-workspace';
import { principalFilters, readPrincipalPresentation } from './principal-presentation';
import type { PrincipalOverview } from '@/components/principal-overview';

type Search = Record<string, string | string[] | undefined>;
type Session = Awaited<ReturnType<typeof pageSession>>;

async function PrincipalDashboard({
  me,
  today,
  query,
}: {
  me: Session;
  today: string;
  query: Search;
}) {
  const filters = principalFilters(query);
  let overview: PrincipalOverview | undefined;
  let errorCode: string | undefined;
  try {
    const context = contextFromToken((await cookies()).get(cookieName())?.value);
    overview = await readPrincipalPresentation(context, filters, me.actions);
  } catch (error) {
    errorCode =
      error instanceof AppError
        ? error.code
        : error instanceof ZodError
          ? 'INVALID_INPUT'
          : 'SERVICE_UNAVAILABLE';
    logEvent('erp.principal-presentation.failed', requestId(), errorCode);
  }
  return (
    <PrincipalWorkspace
      overview={overview}
      errorCode={errorCode}
      filters={filters}
      today={today}
      canCheckFeeStatus={
        me.actions.includes('fees.status.read') && me.actions.includes('registry.roster')
      }
    />
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<Search> }) {
  const me = await pageSession();
  const { overview, ...filters } = await searchParams;
  if (overview !== '1' && Object.keys(filters).length === 0) {
    return (
      <WorkspaceShell me={me} title={`Welcome, ${me.displayName}`} home>
        <WorkspaceHome me={me} />
      </WorkspaceShell>
    );
  }

  const today = localDate();
  const isPrincipal = me.roles.includes('Principal');
  return (
    <WorkspaceShell
      me={me}
      title="Dashboard"
      principalDashboard={isPrincipal}
      roleDashboard={!isPrincipal}
    >
      <Suspense fallback={<WorkspaceSkeleton label="Loading activity" />}>
        {isPrincipal ? (
          <PrincipalDashboard me={me} today={today} query={filters} />
        ) : (
          <DashboardWorkspace roles={me.roles} actions={me.actions} userId={me.id} today={today} />
        )}
      </Suspense>
    </WorkspaceShell>
  );
}
