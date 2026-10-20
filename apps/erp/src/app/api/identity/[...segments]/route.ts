import { NextRequest, NextResponse } from 'next/server';
import { ZodError, z } from 'zod';
import { AppError, errorResponse, jsonInput, requestId, requireOrigin } from '@/server/http';
import {
  beginMfa,
  changePassword,
  checkCsrf,
  completeReset,
  contextFromToken,
  emailSchema,
  login,
  logout,
  passwordSchema,
  recoverMfa,
  requestReset,
  sessionView,
  verifyMfa,
} from '@/server/identity/auth';
import {
  createAccount,
  createInput,
  listAccounts,
  readAccount,
  readProtected,
  updateAccount,
  updateInput,
} from '@/server/identity/accounts';
import { cookieName, cookieOptions } from '@/server/identity/cookies';
import type { Context } from '@/server/identity/types';
export const dynamic = 'force-dynamic';
async function handle(
  request: NextRequest,
  { params }: { params: Promise<{ segments: string[] }> },
) {
  const id = requestId();
  try {
    const parts = (await params).segments,
      path = parts.join('/'),
      method = request.method;
    const ok = (data: unknown, status = 200) =>
      NextResponse.json({ ok: true, data, requestId: id }, { status });
    async function setSession(result: {
      token: string;
      context: Context;
      recoveryCodes?: string[];
    }) {
      const response = ok({
        ...(await sessionView(result.context)),
        ...(result.recoveryCodes ? { recoveryCodes: result.recoveryCodes } : {}),
      });
      response.cookies.set(cookieName(), result.token, cookieOptions);
      return response;
    }
    if (method === 'POST') requireOrigin(request);
    if (method === 'POST' && path === 'form-unavailable')
      throw new AppError(
        'JAVASCRIPT_REQUIRED',
        415,
        'Secure ERP forms require JavaScript. Return to the form and enable JavaScript.',
      );
    if (method === 'POST' && path === 'login') {
      const input = z
        .object({ email: emailSchema, password: z.string().min(1).max(128) })
        .strict()
        .parse(await jsonInput(request));
      return await setSession(await login(input.email, input.password, id));
    }
    if (method === 'POST' && path === 'password/request-reset') {
      const input = z
        .object({ email: emailSchema })
        .strict()
        .parse(await jsonInput(request));
      await requestReset(input.email, id);
      return ok(
        {
          message:
            'If an enabled synthetic account exists, reset instructions are queued for the local mail sink.',
        },
        202,
      );
    }
    if (method === 'POST' && path === 'password/reset') {
      const input = z
        .object({ token: z.string().max(96), password: passwordSchema })
        .strict()
        .parse(await jsonInput(request));
      await completeReset(input.token, input.password, id);
      const response = ok({ message: 'Password reset. Sign in again; MFA remains enabled.' });
      response.cookies.set(cookieName(), '', { ...cookieOptions, maxAge: 0 });
      return response;
    }
    const context = contextFromToken(request.cookies.get(cookieName())?.value);
    if (method === 'GET' && path === 'session') return ok(await sessionView(context));
    if (method !== 'GET') {
      requireOrigin(request);
      checkCsrf(context, request.headers.get('x-csrf-token'));
    }
    if (method === 'POST' && path === 'logout') {
      try {
        await logout(context, id);
      } catch (error) {
        if (!(error instanceof AppError && error.status === 401)) throw error;
      }
      const response = ok({ signedOut: true });
      response.cookies.set(cookieName(), '', { ...cookieOptions, maxAge: 0 });
      return response;
    }
    if (method === 'POST' && path === 'mfa/enroll') {
      const input = z
        .object({ password: z.string().min(1).max(128) })
        .strict()
        .parse(await jsonInput(request));
      return ok(await beginMfa(context, input.password, id));
    }
    if (method === 'POST' && ['mfa/confirm', 'mfa/verify', 'mfa/recover'].includes(path)) {
      const input = z
        .object({ code: z.string().min(6).max(40) })
        .strict()
        .parse(await jsonInput(request));
      return await setSession(
        path === 'mfa/recover'
          ? await recoverMfa(context, input.code, id)
          : await verifyMfa(context, input.code, id, path === 'mfa/confirm'),
      );
    }
    if (method === 'POST' && path === 'password/change') {
      const input = z
        .object({ currentPassword: z.string().min(1).max(128), password: passwordSchema })
        .strict()
        .parse(await jsonInput(request));
      return await setSession(
        await changePassword(context, input.currentPassword, input.password, id),
      );
    }
    if (method === 'GET' && path === 'accounts') return ok(await listAccounts(context));
    if (method === 'POST' && path === 'accounts')
      return ok(await createAccount(context, createInput.parse(await jsonInput(request)), id), 201);
    if (parts[0] === 'accounts' && parts.length === 2) {
      if (method === 'GET') return ok(await readAccount(context, parts[1]));
      if (method === 'PATCH') {
        await updateAccount(context, parts[1], updateInput.parse(await jsonInput(request)), id);
        return ok({ saved: true });
      }
    }
    if (method === 'GET' && parts[0] === 'files' && parts.length === 2) {
      const bytes = await readProtected(context, parts[1], id);
      return new NextResponse(new Uint8Array(bytes), {
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': 'attachment; filename="private-document.txt"',
          'X-Request-Id': id,
        },
      });
    }
    throw new AppError('NOT_FOUND', 404);
  } catch (error) {
    if (error instanceof ZodError)
      return errorResponse(
        new AppError('INVALID_INPUT', 400, error.issues[0]?.message ?? 'Check your input.'),
        id,
      );
    if ((error as { code?: number }).code === 11000)
      return errorResponse(
        new AppError('DUPLICATE_RECORD', 409, 'A record with that identifier already exists.'),
        id,
      );
    return errorResponse(error, id);
  }
}
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
