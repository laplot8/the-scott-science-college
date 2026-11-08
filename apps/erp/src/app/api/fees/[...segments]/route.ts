import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError, errorResponse, jsonInput, requestId, requireOrigin } from '@/server/http';
import { checkCsrf, contextFromToken } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import { requireFinancialWorkspace } from '@/server/identity/policy';
import {
  feeView,
  feeReceipt,
  paymentStatus,
  proposePlan,
  chargeStudent,
  payStudent,
  proposeAdjustment,
  reviewFee,
} from '@/server/fees/service';
import { searchFeeStudents } from '@/server/fees/status-roster';
export const dynamic = 'force-dynamic';
async function handle(req: NextRequest, { params }: { params: Promise<{ segments: string[] }> }) {
  const id = requestId();
  try {
    const p = (await params).segments,
      path = p.join('/'),
      context = contextFromToken(req.cookies.get(cookieName())?.value),
      key = req.headers.get('idempotency-key') ?? '';
    const ok = (data: unknown) =>
      NextResponse.json(
        { ok: true, data, requestId: id },
        { headers: { 'Cache-Control': 'private, no-store' } },
      );
    if (req.method === 'GET' && path === 'status')
      return ok(await paymentStatus(context, Object.fromEntries(req.nextUrl.searchParams)));
    if (req.method === 'GET' && path === 'status/students')
      return ok(await searchFeeStudents(context, Object.fromEntries(req.nextUrl.searchParams)));
    await requireFinancialWorkspace(context);
    if (req.method === 'GET') {
      if (path === 'view')
        return ok(await feeView(context, Object.fromEntries(req.nextUrl.searchParams)));
      if (p.length === 2 && p[1] === 'receipt')
        return new NextResponse(await feeReceipt(context, p[0]), {
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Content-Disposition': 'attachment; filename="synthetic-fee-receipt.txt"',
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        });
    } else {
      requireOrigin(req);
      checkCsrf(context, req.headers.get('x-csrf-token'));
      const input = await jsonInput(req);
      if (path === 'plans') return ok(await proposePlan(context, input, key));
      if (path === 'charges') return ok(await chargeStudent(context, input, key));
      if (path === 'payments') return ok(await payStudent(context, input, key));
      if (path === 'adjustments') return ok(await proposeAdjustment(context, input, key));
      if (p.length === 2 && p[1] === 'review')
        return ok(await reviewFee(context, p[0], input, key));
    }
    throw new AppError('NOT_FOUND', 404);
  } catch (e) {
    if (e instanceof ZodError)
      return errorResponse(new AppError('INVALID_INPUT', 400, e.issues[0]?.message), id);
    if ((e as { code?: number }).code === 11000)
      return errorResponse(
        new AppError(
          'DUPLICATE_RECORD',
          409,
          'This charge period, payment reference or reversal has already been recorded.',
        ),
        id,
      );
    return errorResponse(e, id);
  }
}
export const GET = handle;
export const POST = handle;
