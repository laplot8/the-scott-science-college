import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { dashboardView } from '@/server/dashboard/service';
import { contextFromToken } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import { AppError, errorResponse, requestId } from '@/server/http';
export async function GET(req: NextRequest) {
  const id = requestId();
  try {
    return NextResponse.json(
      {
        ok: true,
        data: await dashboardView(
          contextFromToken(req.cookies.get(cookieName())?.value),
          Object.fromEntries(req.nextUrl.searchParams),
        ),
        requestId: id,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (e) {
    return errorResponse(
      e instanceof ZodError ? new AppError('INVALID_INPUT', 400, 'Invalid dashboard filters.') : e,
      id,
    );
  }
}
