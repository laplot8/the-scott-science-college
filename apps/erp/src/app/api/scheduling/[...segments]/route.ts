import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError, errorResponse, jsonInput, requestId, requireOrigin } from '@/server/http';
import { checkCsrf, contextFromToken } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import {
  saveSetting,
  settings,
  choices,
  bindAssignment,
  createDraft,
  editDraft,
  publishDraft,
  restoreVersion,
  versions,
  schedule,
  availableReplacementTeachers,
} from '@/server/scheduling/service';
export const dynamic = 'force-dynamic';
async function handle(req: NextRequest, { params }: { params: Promise<{ segments: string[] }> }) {
  const id = requestId();
  try {
    const parts = (await params).segments,
      path = parts.join('/'),
      context = contextFromToken(req.cookies.get(cookieName())?.value),
      key = req.headers.get('idempotency-key') ?? '';
    const ok = (data: unknown, status = 200) =>
      NextResponse.json({ ok: true, data, requestId: id }, { status });
    if (req.method !== 'GET') {
      requireOrigin(req);
      checkCsrf(context, req.headers.get('x-csrf-token'));
    }
    if (path === 'settings' && req.method === 'GET')
      return ok(await settings(context, Object.fromEntries(req.nextUrl.searchParams)));
    if (path === 'choices' && req.method === 'GET')
      return ok(await choices(context, Object.fromEntries(req.nextUrl.searchParams)));
    if (path === 'settings' && req.method === 'POST')
      return ok(await saveSetting(context, await jsonInput(req), key), 201);
    if (parts[0] === 'settings' && parts.length === 2 && req.method === 'PATCH')
      return ok(await saveSetting(context, await jsonInput(req), key, parts[1]));
    if (path === 'assignments' && req.method === 'POST')
      return ok(await bindAssignment(context, await jsonInput(req), key));
    if (path === 'versions' && req.method === 'GET') return ok(await versions(context));
    if (path === 'versions' && req.method === 'POST')
      return ok(await createDraft(context, await jsonInput(req, 32768), key), 201);
    if (parts[0] === 'versions' && parts.length === 2 && req.method === 'PATCH')
      return ok(await editDraft(context, parts[1], await jsonInput(req, 32768), key));
    if (
      parts[0] === 'versions' &&
      parts.length === 3 &&
      req.method === 'POST' &&
      parts[2] === 'publish'
    )
      return ok(await publishDraft(context, parts[1], await jsonInput(req), key));
    if (
      parts[0] === 'versions' &&
      parts.length === 3 &&
      req.method === 'POST' &&
      parts[2] === 'restore'
    )
      return ok(await restoreVersion(context, parts[1], await jsonInput(req), key));
    if (path === 'week' && req.method === 'GET')
      return ok(await schedule(context, Object.fromEntries(req.nextUrl.searchParams)));
    if (path === 'replacement-candidates' && req.method === 'GET')
      return ok(
        await availableReplacementTeachers(
          context,
          req.nextUrl.searchParams.get('sectionId') ?? '',
          req.nextUrl.searchParams.get('periodId') ?? '',
          req.nextUrl.searchParams.get('date') ?? '',
          req.nextUrl.searchParams.get('subjectId') ?? '',
        ),
      );
    throw new AppError('NOT_FOUND', 404);
  } catch (e) {
    if (e instanceof ZodError)
      return errorResponse(
        new AppError('INVALID_INPUT', 400, e.issues[0]?.message ?? 'Check input.'),
        id,
      );
    if ((e as { code?: number }).code === 11000)
      return errorResponse(
        new AppError('DUPLICATE_RECORD', 409, 'A setting or operation already exists.'),
        id,
      );
    return errorResponse(e, id);
  }
}
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
