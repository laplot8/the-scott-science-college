import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError, errorResponse, jsonInput, requestId, requireOrigin } from '@/server/http';
import { checkCsrf, contextFromToken } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import {
  assessmentView,
  createAssessment,
  saveMarks,
  submitAssessment,
  reviewAssessment,
  beginCorrection,
  createScheme,
  updatePolicy,
  studentResults,
  resultSheet,
} from '@/server/assessments/service';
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
    if (req.method !== 'GET') {
      requireOrigin(req);
      checkCsrf(context, req.headers.get('x-csrf-token'));
    }
    if (req.method === 'GET') {
      if (path === 'view') return ok(await assessmentView(context));
      if (path === 'results')
        return ok(await studentResults(context, Object.fromEntries(req.nextUrl.searchParams)));
      if (p.length === 2 && p[1] === 'sheet')
        return new NextResponse(
          await resultSheet(
            context,
            p[0],
            req.nextUrl.searchParams.get('publicationId') ?? undefined,
          ),
          {
            headers: {
              'Content-Type': 'text/csv; charset=utf-8',
              'Content-Disposition': 'attachment; filename="synthetic-own-results.csv"',
              'Cache-Control': 'private, no-store',
              'X-Content-Type-Options': 'nosniff',
            },
          },
        );
    }
    if (req.method === 'POST') {
      //200 schema-bounded marks with300 Unicode remark characters can exceed16KiB.
      const input = await jsonInput(req, p.length === 2 && p[1] === 'marks' ? 327680 : 16384);
      if (path === 'create') return ok(await createAssessment(context, input, key));
      if (path === 'schemes') return ok(await createScheme(context, input, key));
      if (path === 'policy') return ok(await updatePolicy(context, input, key));
      if (p.length === 2) {
        if (p[1] === 'marks') return ok(await saveMarks(context, p[0], input, key));
        if (p[1] === 'submit') return ok(await submitAssessment(context, p[0], input, key));
        if (p[1] === 'review') return ok(await reviewAssessment(context, p[0], input, key));
        if (p[1] === 'correct') return ok(await beginCorrection(context, p[0], input, key));
      }
    }
    throw new AppError('NOT_FOUND', 404);
  } catch (e) {
    if (e instanceof ZodError)
      return errorResponse(new AppError('INVALID_INPUT', 400, e.issues[0]?.message), id);
    if ((e as { code?: number }).code === 11000)
      return errorResponse(new AppError('DUPLICATE_RECORD', 409), id);
    return errorResponse(e, id);
  }
}
export const GET = handle;
export const POST = handle;
