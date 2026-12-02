import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError, errorResponse, jsonInput, requestId, requireOrigin } from '@/server/http';
import { checkCsrf, contextFromToken } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import {
  previewAttendance,
  confirmAttendance,
  attendanceView,
  attendanceRoster,
  requestLeave,
  reviewLeave,
  recordEmployee,
  verifyEmployee,
  requestCorrection,
  reviewCorrection,
  updatePolicy,
  requestEmployeeCorrection,
  reviewEmployeeCorrection,
} from '@/server/attendance/service';
export const dynamic = 'force-dynamic';
async function handle(req: NextRequest, { params }: { params: Promise<{ segments: string[] }> }) {
  const id = requestId();
  try {
    const parts = (await params).segments,
      path = parts.join('/'),
      context = contextFromToken(req.cookies.get(cookieName())?.value),
      key = req.headers.get('idempotency-key') ?? '';
    const ok = (data: unknown) => NextResponse.json({ ok: true, data, requestId: id });
    if (req.method !== 'GET') {
      requireOrigin(req);
      checkCsrf(context, req.headers.get('x-csrf-token'));
    }
    if (req.method === 'GET' && path === 'view') return ok(await attendanceView(context));
    if (req.method === 'GET' && parts.length === 2 && parts[0] === 'roster')
      return ok(await attendanceRoster(context, parts[1]));
    if (req.method === 'POST') {
      const input = await jsonInput(req);
      if (path === 'preview') return ok(await previewAttendance(context, input, key));
      if (path === 'confirm') return ok(await confirmAttendance(context, input, key));
      if (path === 'leaves') return ok(await requestLeave(context, input, key));
      if (path === 'employees') return ok(await recordEmployee(context, input, key));
      if (path === 'corrections') return ok(await requestCorrection(context, input, key));
      if (path === 'policy') return ok(await updatePolicy(context, input, key));
      if (parts.length === 2 && parts[0] === 'leaves')
        return ok(await reviewLeave(context, parts[1], input, key));
      if (parts.length === 2 && parts[0] === 'employees')
        return ok(await verifyEmployee(context, parts[1], input, key));
      if (parts.length === 3 && parts[0] === 'employees' && parts[2] === 'correction')
        return ok(await requestEmployeeCorrection(context, parts[1], input, key));
      if (parts.length === 2 && parts[0] === 'employee-corrections')
        return ok(await reviewEmployeeCorrection(context, parts[1], input, key));
      if (parts.length === 2 && parts[0] === 'corrections')
        return ok(await reviewCorrection(context, parts[1], input, key));
    }
    throw new AppError('NOT_FOUND', 404);
  } catch (e) {
    if (e instanceof ZodError)
      return errorResponse(
        new AppError('INVALID_INPUT', 400, e.issues[0]?.message ?? 'Check input.'),
        id,
      );
    if ((e as { code?: number }).code === 11000)
      return errorResponse(
        new AppError('DUPLICATE_RECORD', 409, 'Attendance already exists; no overwrite occurred.'),
        id,
      );
    return errorResponse(e, id);
  }
}
export const GET = handle;
export const POST = handle;
