import 'server-only';
import { randomUUID } from 'node:crypto';
import { database } from '../db';
import { config } from '../config';
import { AppError } from '../http';
import { audit, rateLimit } from '../platform';
import { actor, localDate } from '../identity/policy';
import { isPrincipal } from '../identity/finance-access';
import { SCHOOL, type Context } from '../identity/types';
import { addDays } from '../scheduling/schema';
import { deterministicAdapter, messages } from './adapter';
import { queryInput, answerSchema, type Answer, type ToolName, type Filters } from './schema';
import { availableTools, authoritySnapshot, guardTool, runReadTool } from './tools';
export interface QueryLog {
  _id: string;
  schoolId: string;
  ownerId: string;
  tool: ToolName | null;
  language: string;
  outcome: string;
  questionCharacters: number;
  sourceCount: number;
  durationMs: number;
  createdAt: Date;
  syntheticOnly: true;
}
export async function assistantView(context: Context) {
  const a = await actor(context);
  if (a.needsMfa) throw new AppError('MFA_REQUIRED', 403);
  const logs = await (
    await database()
  )
    .collection<QueryLog>('aiQueryLogs')
    .find({
      schoolId: SCHOOL,
      ownerId: a.user._id,
      ...(isPrincipal(a.assignments)
        ? { tool: { $nin: ['getOwnFees', 'getClerkPendingRequests'] } }
        : {}),
    })
    .sort({ createdAt: -1, _id: 1 })
    .limit(25)
    .toArray();
  const current = await actor(context);
  if (current.needsMfa || JSON.stringify(a.assignments) !== JSON.stringify(current.assignments))
    throw new AppError('AUTHORIZATION_CHANGED', 409);
  return {
    adapter: config().ERP_AI_LOCAL_ADAPTER,
    externalProcessing: false,
    training: false,
    availableTools: await availableTools(context),
    history: logs.map((l) => ({
      id: l._id,
      tool: l.tool,
      outcome: l.outcome,
      at: l.createdAt.toISOString(),
    })),
    limits: {
      questionCharacters: 600,
      outputBytes: 16000,
      rows: 50,
      sessionQueriesPerFiveMinutes: 10,
      accountQueriesPerHour: 30,
      timeoutMs: 12000,
      visibleTurns: 10,
    },
    retention:
      'No prompts, transcripts or source content are stored. Minimal query metadata is retained locally; institutional retention remains PolicyPending.',
  };
}
export async function answerQuery(
  context: Context,
  raw: unknown,
  signal?: AbortSignal,
): Promise<Answer> {
  const input = queryInput.parse(raw),
    initial = await authoritySnapshot(context),
    db = await database(),
    id = randomUUID(),
    started = Date.now();
  await rateLimit(`ai-session:${context.tokenHash}`, 10, 300);
  await rateLimit(`ai-account:${initial.actor.user._id}`, 30, 3600);
  let selected: ToolName | null = null,
    outcome = 'Failed',
    sourceCount = 0;
  const controller = AbortSignal.any([AbortSignal.timeout(12000), ...(signal ? [signal] : [])]);
  const check = () => {
    if (controller.aborted)
      throw new AppError(
        'QUERY_CANCELLED',
        499,
        'The read was cancelled or timed out. Refine the dates and try again.',
      );
  };
  async function work(): Promise<Answer> {
    check();
    const today = localDate(),
      plan = deterministicAdapter.plan(input, today);
    selected = plan.tool ?? null;
    const filters: Filters = {
      from: plan.from ?? input.from ?? today,
      to: plan.to ?? input.to ?? plan.from ?? input.from ?? today,
      ...(input.sectionId ? { sectionId: input.sectionId } : {}),
      ...(input.subjectId ? { subjectId: input.subjectId } : {}),
    };
    if (filters.to < filters.from || filters.to > addDays(filters.from, 30))
      throw new AppError('INVALID_RANGE', 400, 'Choose at most 31 local dates.');
    const base: Answer = {
      status: 'Clarification',
      adapter: 'Local deterministic demo — not a real AI model',
      text: messages[input.language].clarify,
      tool: selected,
      language: input.language,
      filters,
      rows: [],
      summary: {},
      sources: [],
      truncated: false,
      externalProcessing: false,
      training: false,
    };
    if (config().ERP_AI_LOCAL_ADAPTER === 'disabled')
      return { ...base, status: 'Unavailable', text: messages[input.language].unavailable };
    if (plan.refuse) return { ...base, status: 'Refused', text: messages[input.language].refuse };
    if (plan.clarify || !plan.tool) return base;
    if (
      (filters.sectionId || filters.subjectId) &&
      ![
        'getClassAttendanceSummary',
        'getSubjectPerformance',
        'getPrincipalOperationalSummary',
      ].includes(plan.tool)
    )
      throw new AppError(
        'INVALID_FILTERS',
        400,
        'This read uses your own records; class selectors are unavailable.',
      );
    if (plan.tool === 'getPrincipalOperationalSummary' && filters.subjectId)
      throw new AppError(
        'INVALID_FILTERS',
        400,
        'The operational overview accepts a section filter, not a subject selector.',
      );
    if (
      (plan.tool === 'getClassAttendanceSummary' || plan.tool === 'getSubjectPerformance') &&
      (!filters.sectionId || !filters.subjectId)
    )
      return base;
    check();
    await guardTool(context, plan.tool, filters);
    check();
    const data = await runReadTool(context, plan.tool, filters);
    check();
    await guardTool(context, plan.tool, filters);
    const after = await authoritySnapshot(context);
    check();
    if (after.fingerprint !== initial.fingerprint)
      throw new AppError(
        'AUTHORIZATION_CHANGED',
        409,
        'Your access changed. Refresh and ask again.',
      );
    const answer = answerSchema.parse({
      ...base,
      ...data,
      status: 'Answer',
      text: messages[input.language].answer,
    });
    if (Buffer.byteLength(JSON.stringify(answer), 'utf8') > 16000)
      throw new AppError(
        'NARROW_FILTERS',
        413,
        'The authorized result is too large. Choose a narrower period.',
      );
    return answer;
  }
  let removeListener = () => {};
  try {
    const cancelled = new Promise<never>((_, reject) => {
      const cancel = () =>
        reject(new AppError('QUERY_CANCELLED', 499, 'The read was cancelled or timed out.'));
      controller.addEventListener('abort', cancel, { once: true });
      removeListener = () => controller.removeEventListener('abort', cancel);
      if (controller.aborted) cancel();
    });
    const response = await Promise.race([work(), cancelled]);
    // Also revalidate clarification/refusal/no-provider responses; no stale session can release a response.
    const after = await authoritySnapshot(context);
    check();
    if (after.fingerprint !== initial.fingerprint) throw new AppError('AUTHORIZATION_CHANGED', 409);
    outcome = response.status;
    sourceCount = response.sources.length;
    await audit(db, {
      actorId: initial.actor.user._id,
      action: 'ai.read',
      resourceId: selected ?? SCHOOL,
      requestId: id,
      outcome: response.status === 'Refused' ? 'denied' : 'allowed',
    });
    return answerSchema.parse(response);
  } catch (e) {
    outcome =
      e instanceof AppError && e.status === 499
        ? 'Cancelled'
        : e instanceof AppError && [401, 403, 404].includes(e.status)
          ? 'Denied'
          : 'Failed';
    if (e instanceof AppError && [403, 404].includes(e.status))
      throw new AppError(
        'FORBIDDEN',
        403,
        'These sources are unavailable for your current permissions.',
      );
    throw e;
  } finally {
    removeListener();
    await db.collection<QueryLog>('aiQueryLogs').insertOne({
      _id: id,
      schoolId: SCHOOL,
      ownerId: initial.actor.user._id,
      tool: selected,
      language: input.language,
      outcome,
      questionCharacters: input.message.length,
      sourceCount,
      durationMs: Date.now() - started,
      createdAt: new Date(),
      syntheticOnly: true,
    });
  }
}
