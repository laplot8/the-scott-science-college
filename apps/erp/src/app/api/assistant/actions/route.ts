import { NextRequest, NextResponse } from 'next/server';
import { z, ZodError } from 'zod';
import { contextFromToken, checkCsrf } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import { AppError, errorResponse, requestId, requireOrigin, jsonInput } from '@/server/http';
import { actionsView, proposeAction, confirmAction, cancelAction } from '@/server/ai/actions';
async function handle(req: NextRequest) {
  const id = requestId();
  try {
    const context = contextFromToken(req.cookies.get(cookieName())?.value);
    let data: unknown;
    if (req.method === 'GET')
      data = await actionsView(context, Object.fromEntries(req.nextUrl.searchParams));
    else {
      requireOrigin(req);
      checkCsrf(context, req.headers.get('x-csrf-token'));
      if ([...req.nextUrl.searchParams].length) throw new AppError('INVALID_INPUT', 400);
      const v = z
        .object({ operation: z.enum(['Propose', 'Confirm', 'Cancel']), payload: z.unknown() })
        .strict()
        .parse(await jsonInput(req));
      data = await (v.operation === 'Propose'
        ? proposeAction(context, v.payload)
        : v.operation === 'Confirm'
          ? confirmAction(context, v.payload)
          : cancelAction(context, v.payload));
    }
    return NextResponse.json(
      { ok: true, data, requestId: id },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (e) {
    const response = errorResponse(
      e instanceof ZodError
        ? new AppError(
            'INVALID_INPUT',
            400,
            'Use the supported action fields. Stable roll numbers, not names, identify absentees.',
          )
        : e,
      id,
    );
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  }
}
export const GET = handle;
export const POST = handle;
