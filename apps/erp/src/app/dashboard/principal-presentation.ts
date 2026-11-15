import 'server-only';
import { z } from 'zod';
import { principalLinks, principalMetrics, principalQueues } from '@/components/principal-overview';
import type {
  PrincipalFilters,
  PrincipalLink,
  PrincipalMetric,
  PrincipalOverview,
  PrincipalQueue,
} from '@/components/principal-overview';
import { dashboardView } from '@/server/dashboard/service';
import { AppError } from '@/server/http';
import type { Action, Context } from '@/server/identity/types';

type Dashboard = Awaited<ReturnType<typeof dashboardView>>;
type Search = Record<string, string | string[] | undefined>;

export function principalFilters(search: Search): PrincipalFilters {
  const get = (key: string) => {
    const value = search[key];
    return (Array.isArray(value) ? value.at(-1) : value) || undefined;
  };
  const queue = get('queue');
  return {
    from: get('from'),
    to: get('to'),
    sectionId: get('sectionId'),
    page: get('page'),
    queue: queue && Object.hasOwn(principalQueues, queue) ? (queue as PrincipalQueue) : 'approvals',
  };
}

export function projectPrincipalOverview(
  view: Dashboard,
  queue: PrincipalQueue,
  actions: readonly Action[] = [],
): PrincipalOverview {
  const [reviewLabel, reviewPath] = principalQueues[queue];
  if (
    view.role !== 'Principal' ||
    view.search !== reviewLabel ||
    view.exceptions.some(
      (item) =>
        item.label !== reviewLabel ||
        item.href !== reviewPath ||
        !z.uuid().safeParse(item.id).success,
    )
  ) {
    throw new AppError('OVERVIEW_UNAVAILABLE', 503);
  }
  const metrics: PrincipalOverview['metrics'] = {};
  for (const key of Object.keys(principalMetrics) as PrincipalMetric[]) {
    const [label, href] = principalMetrics[key];
    const card = view.cards.find((item) => item.label === label && item.href === href);
    if (card && /^\d+$/.test(card.value) && Number.isSafeInteger(Number(card.value))) {
      metrics[key] = Number(card.value);
    }
  }
  const activeStudents = view.sectionId ? undefined : view.activeStudentCount;
  return {
    from: view.from,
    to: view.to,
    page: view.page,
    total: view.total,
    hasNext: view.hasNext,
    metrics,
    ...(activeStudents !== undefined ? { activeStudents } : {}),
    journeys: (Object.keys(principalLinks) as PrincipalLink[]).filter((href) => {
      if (href === '/reports') return actions.includes('report.read');
      if (href === '/assessments' && actions.includes('assessment.monitor')) return true;
      return view.journeys.some((journey) => journey.href === href);
    }),
    reviews: view.exceptions.map((item) => item.id),
  };
}

export async function readPrincipalPresentation(
  context: Context,
  filters: PrincipalFilters,
  actions: readonly Action[],
) {
  const view = await dashboardView(context, {
    role: 'Principal',
    from: filters.from,
    to: filters.to,
    sectionId: filters.sectionId,
    page: filters.page,
    // Restrict pagination to one known academic queue, including its server total.
    search: principalQueues[filters.queue][0],
  });
  return projectPrincipalOverview(view, filters.queue, actions);
}
