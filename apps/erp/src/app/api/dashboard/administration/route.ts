import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { dashboardAdministration } from '@/server/dashboard/administration';
import { contextFromToken } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import { AppError, errorResponse, requestId } from '@/server/http';

export async function GET(req: NextRequest) {
  const id = requestId();
  try {
    const data = await dashboardAdministration(
      contextFromToken(req.cookies.get(cookieName())?.value),
      Object.fromEntries(req.nextUrl.searchParams),
    );
    return NextResponse.json(
      { ok: true, data, requestId: id },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return errorResponse(
      error instanceof ZodError ? new AppError('INVALID_INPUT', 400) : error,
      id,
    );
  }
}
