import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { ZodError, type ZodType } from '@/lib/validation/runtime';
import { AppError } from './errors';
import { logEvent } from './logging';
import { env } from './env';
export function success<T>(data: T, requestId: string, status = 200) {
  return NextResponse.json(
    { success: true, data, requestId },
    { status, headers: { 'Cache-Control': 'no-store', 'X-Request-ID': requestId } },
  );
}
export function endpoint(handler: (request: Request, requestId: string) => Promise<Response>) {
  return async (request: Request) => {
    const requestId = randomUUID();
    let auditId: string | undefined;
    try {
      const path = new URL(request.url).pathname;
      if (
        path.startsWith('/api/editor/') &&
        ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method)
      ) {
        const { requireEditor } = await import('./auth/session');
        const actor = await requireEditor();
        const { rateLimit } = await import('./rate-limit');
        await rateLimit(request, 'editorial-mutation-global', 100, String(actor._id));
        const { EditorialAudit } = await import('@/models/editorial-audit');
        auditId = String(
          (
            await EditorialAudit.create({
              actorId: actor._id,
              path,
              method: request.method as 'POST' | 'PATCH' | 'PUT' | 'DELETE',
            })
          )._id,
        );
      }
      const response = await handler(request, requestId);
      if (auditId) {
        const { EditorialAudit } = await import('@/models/editorial-audit');
        let resourceId: string | undefined;
        try {
          const data = await response.clone().json();
          if (/^[a-f0-9]{24}$/.test(data?.data?.id ?? '')) resourceId = data.data.id;
        } catch {}
        await EditorialAudit.updateOne(
          { _id: auditId },
          {
            $set: {
              outcome: response.ok ? 'completed' : 'failed',
              status: response.status,
              resourceId,
            },
          },
        );
      }
      return response;
    } catch (error) {
      if (auditId) {
        const { EditorialAudit } = await import('@/models/editorial-audit');
        await EditorialAudit.updateOne({ _id: auditId }, { $set: { outcome: 'failed' } }).catch(
          () =>
            logEvent('editorial_audit_outcome_pending', {
              requestId,
              code: 'DATABASE_UNAVAILABLE',
            }),
        );
      }
      let failure =
        error instanceof AppError
          ? error
          : new AppError('INTERNAL_ERROR', 500, 'The request could not be completed.');
      if (error instanceof ZodError)
        failure = new AppError(
          'VALIDATION_ERROR',
          422,
          'Check the highlighted fields.',
          Object.fromEntries(error.issues.map((i) => [i.path.join('.'), [i.message]])),
        );
      if (error && typeof error === 'object' && 'code' in error && error.code === 11000)
        failure = new AppError(
          'CONFLICT',
          409,
          'This change conflicts with an existing record. Refresh the saved record before trying again.',
        );
      if (
        error instanceof Error &&
        (error.message === 'DATABASE_UNAVAILABLE' ||
          /Mongo(?:ServerSelection|Network|NotConnected)/.test(error.name))
      )
        failure = new AppError(
          'DATABASE_UNAVAILABLE',
          503,
          'The service is temporarily unavailable. Please try again.',
        );
      logEvent('request_failed', { requestId, code: failure.code, status: failure.status });
      return NextResponse.json(
        {
          success: false,
          error: {
            code: failure.code,
            message: failure.message,
            ...(failure.fields ? { fields: failure.fields } : {}),
          },
          requestId,
        },
        {
          status: failure.status,
          headers: {
            'Cache-Control': 'no-store',
            'X-Request-ID': requestId,
            ...(failure.code === 'RATE_LIMITED' ? { 'Retry-After': '60' } : {}),
          },
        },
      );
    }
  };
}
export function requireOrigin(request: Request) {
  const configured = new URL(env().APP_URL);
  const allowed = new Set([configured.origin]);
  if (env().NODE_ENV !== 'production' && ['localhost', '127.0.0.1'].includes(configured.hostname)) {
    const alias = new URL(configured);
    alias.hostname = configured.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
    allowed.add(alias.origin);
  }
  if (!allowed.has(request.headers.get('origin') ?? ''))
    throw new AppError('FORBIDDEN', 403, 'Request origin is not allowed.');
}
export async function body<T>(request: Request, schema: ZodType<T>, maxBytes = 16384) {
  requireOrigin(request);
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    throw new AppError('VALIDATION_ERROR', 415, 'Use application/json.');
  const limit = Math.min(maxBytes, 65536);
  if (Number(request.headers.get('content-length') ?? 0) > limit)
    throw new AppError('PAYLOAD_TOO_LARGE', 413, 'The request is too large.');
  const reader = request.body?.getReader();
  if (!reader) throw new AppError('VALIDATION_ERROR', 400, 'JSON body is required.');
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) {
      await reader.cancel();
      throw new AppError('PAYLOAD_TOO_LARGE', 413, 'The request is too large.');
    }
    chunks.push(value);
  }
  try {
    return schema.parse(JSON.parse(Buffer.concat(chunks).toString('utf8')));
  } catch (error) {
    if (error instanceof ZodError) throw error;
    throw new AppError('VALIDATION_ERROR', 400, 'Invalid JSON body.');
  }
}
