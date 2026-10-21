import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError, errorResponse, jsonInput, requestId, requireOrigin } from '@/server/http';
import { checkCsrf, contextFromToken } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import { database } from '@/server/db';
import {
  communicationView,
  createNotice,
  editNotice,
  transitionNotice,
  reviewNotice,
  noticeDto,
  createTicket,
  ticketDto,
  triageTicket,
  routeTicket,
  replyTicket,
  transitionTicket,
  bindHandler,
  revokeHandler,
  fileParent,
  inbox,
  markRead,
} from '@/server/communications/service';
import { dispatchJob } from '@/server/communications/delivery';
import { uploadFile, scanFile, downloadFile, fileBytes } from '@/server/communications/files';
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
      if (path === 'view') {
        if ([...req.nextUrl.searchParams.keys()].some((k) => !['record', 'ticketPage'].includes(k)))
          throw new AppError('INVALID_INPUT', 400);
        return ok(
          await communicationView(context, req.nextUrl.searchParams.get('record') ?? undefined, {
            ticketPage: req.nextUrl.searchParams.get('ticketPage') ?? '1',
          }),
        );
      }
      if (path === 'inbox') return ok(await inbox(context));
      if (p.length === 2 && p[0] === 'notices') return ok(await noticeDto(context, p[1]));
      if (p.length === 2 && p[0] === 'tickets') return ok(await ticketDto(context, p[1]));
      if (p.length === 2 && p[0] === 'files') {
        const f = await downloadFile(context, p[1]);
        return new NextResponse(new Uint8Array(f.bytes), {
          headers: {
            'Content-Type': f.mime,
            'Content-Disposition': `attachment; filename="${f.name}"`,
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; sandbox",
          },
        });
      }
    }
    if (req.method === 'POST') {
      if (
        p.length === 4 &&
        p[0] === 'uploads' &&
        ['Notice', 'Ticket'].includes(p[1]) &&
        ['Public', 'Internal'].includes(p[3])
      ) {
        const kind = p[1] as 'Notice' | 'Ticket',
          visibility = p[3] as 'Public' | 'Internal';
        await fileParent(context, kind, p[2], await database(), undefined, true, visibility);
        return ok(
          await uploadFile(
            context,
            kind,
            p[2],
            visibility,
            req.headers.get('x-file-name') ?? '',
            req.headers.get('content-type') ?? '',
            await fileBytes(req),
            key,
          ),
        );
      }
      const v = await jsonInput(req);
      if (path === 'notices') return ok(await createNotice(context, v, key));
      if (path === 'tickets') return ok(await createTicket(context, v, key));
      if (path === 'handlers') return ok(await bindHandler(context, v, key));
      if (p.length === 2 && p[0] === 'notices') return ok(await editNotice(context, p[1], v, key));
      if (p.length === 3 && p[0] === 'notices') {
        if (p[2] === 'submit') return ok(await transitionNotice(context, p[1], v, key));
        if (p[2] === 'archive') return ok(await transitionNotice(context, p[1], v, key, true));
        if (p[2] === 'review') return ok(await reviewNotice(context, p[1], v, key));
      }
      if (p.length === 3 && p[0] === 'tickets') {
        if (p[2] === 'triage') return ok(await triageTicket(context, p[1], v, key));
        if (p[2] === 'route') return ok(await routeTicket(context, p[1], v, key));
        if (p[2] === 'reply') return ok(await replyTicket(context, p[1], v, key));
        if (p[2] === 'state') return ok(await transitionTicket(context, p[1], v, key));
      }
      if (p.length === 3 && p[0] === 'notifications' && p[2] === 'read')
        return ok(await markRead(context, p[1], key));
      if (p.length === 3 && p[0] === 'handlers' && p[2] === 'revoke')
        return ok(await revokeHandler(context, p[1], v, key));
      if (p.length === 3 && p[0] === 'jobs' && p[2] === 'retry')
        return ok(await dispatchJob(context, p[1], key));
      if (p.length === 3 && p[0] === 'files' && ['scan', 'unlink'].includes(p[2]))
        return ok(await scanFile(context, p[1], v, key, p[2] === 'unlink'));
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
