import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { contextFromToken, checkCsrf } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import { AppError, errorResponse, requestId, requireOrigin, jsonInput } from '@/server/http';
import { assistantView, answerQuery } from '@/server/ai/service';
async function handle(req: NextRequest) {
  const id = requestId();
  try {
    const context = contextFromToken(req.cookies.get(cookieName())?.value);
    if ([...req.nextUrl.searchParams].length) throw new AppError('INVALID_INPUT', 400);
    if (req.method === 'GET')
      return NextResponse.json(
        { ok: true, data: await assistantView(context), requestId: id },
        { headers: { 'Cache-Control': 'private, no-store' } },
      );
    requireOrigin(req);
    checkCsrf(context, req.headers.get('x-csrf-token'));
    return NextResponse.json(
      {
        ok: true,
        data: await answerQuery(context, await jsonInput(req), req.signal),
        requestId: id,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (e) {
    const response = errorResponse(
      e instanceof ZodError
        ? new AppError('INVALID_INPUT', 400, 'Use the supported read tool and filter fields.')
        : e,
      id,
    );
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  }
}
export const GET = handle;
export const POST = handle;
