import { NextRequest, NextResponse } from 'next/server';
import { z, ZodError } from 'zod';
import { contextFromToken, checkCsrf } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import { requestId, AppError, errorResponse, requireOrigin, jsonInput } from '@/server/http';
import {
  reportView,
  reportCatalog,
  reportRoster,
  requestReport,
  retryReport,
  releaseReport,
  mintDownload,
  downloadReport,
} from '@/server/reports/service';
import { reportAnalytics } from '@/server/reports/analytics';
type Params = { params: Promise<{ segments?: string[] }> };
async function handle(req: NextRequest, { params }: Params) {
  const rid = requestId();
  try {
    const context = contextFromToken(req.cookies.get(cookieName())?.value),
      segments = (await params).segments ?? [],
      path = segments.join('/');
    let data: unknown;
    if (req.method === 'GET') {
      const q = Object.fromEntries(req.nextUrl.searchParams);
      if (path === 'download/' + segments[1] && segments.length === 2) {
        if (Object.keys(q).length) throw new AppError('INVALID_INPUT', 400);
        const result = await downloadReport(
          context,
          z.uuid().parse(segments[1]),
          req.headers.get('x-report-download'),
        );
        return new NextResponse(new Uint8Array(result.bytes), {
          headers: {
            'Content-Type': result.mime,
            'Content-Disposition': `attachment; filename="${result.filename}"`,
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; sandbox",
          },
        });
      }
      if (path === '' || path === 'view') data = await reportView(context, q);
      else if (path === 'catalog') data = await reportCatalog(context, q);
      else if (path === 'roster') data = await reportRoster(context, q);
      else if (path === 'analytics') data = await reportAnalytics(context, q);
      else throw new AppError('NOT_FOUND', 404);
    } else {
      requireOrigin(req);
      checkCsrf(context, req.headers.get('x-csrf-token'));
      if ([...req.nextUrl.searchParams].length) throw new AppError('INVALID_INPUT', 400);
      const body = await jsonInput(req),
        key = req.headers.get('idempotency-key') ?? '';
      if (path === 'request') data = await requestReport(context, body, key);
      else if (path === 'download-grant') data = await mintDownload(context, body);
      else if (segments.length === 2 && segments[0] === 'retry')
        data = await retryReport(context, z.uuid().parse(segments[1]), body, key);
      else if (segments.length === 2 && segments[0] === 'release')
        data = await releaseReport(context, z.uuid().parse(segments[1]), body, key);
      else throw new AppError('NOT_FOUND', 404);
    }
    return NextResponse.json(
      { ok: true, data, requestId: rid },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (e) {
    const res = errorResponse(
      e instanceof ZodError
        ? new AppError(
            'INVALID_INPUT',
            400,
            'Use valid authorized report scope, dates and request fields.',
          )
        : e,
      rid,
    );
    res.headers.set('Cache-Control', 'private, no-store');
    return res;
  }
}
export const GET = handle;
export const POST = handle;
