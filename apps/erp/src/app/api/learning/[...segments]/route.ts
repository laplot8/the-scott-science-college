import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError, errorResponse, jsonInput, requestId, requireOrigin } from '@/server/http';
import { checkCsrf, contextFromToken } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import {
  createItem,
  editItem,
  transitionItem,
  createSubmission,
  editSubmission,
  reviewSubmission,
  learningView,
  updatePolicy,
  itemAccess,
  fileParent,
} from '@/server/learning/service';
import { database } from '@/server/db';
import { uploadFile, scanFile, downloadFile, fileBytes } from '@/server/learning/files';
export const dynamic = 'force-dynamic';
async function handle(req: NextRequest, { params }: { params: Promise<{ segments: string[] }> }) {
  const id = requestId();
  try {
    const parts = (await params).segments,
      path = parts.join('/'),
      context = contextFromToken(req.cookies.get(cookieName())?.value),
      key = req.headers.get('idempotency-key') ?? '';
    const ok = (data: unknown) =>
      NextResponse.json(
        { ok: true, data, requestId: id },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    if (req.method !== 'GET') {
      requireOrigin(req);
      checkCsrf(context, req.headers.get('x-csrf-token'));
    }
    if (req.method === 'GET') {
      if (path === 'view')
        return ok(await learningView(context, Object.fromEntries(req.nextUrl.searchParams)));
      if (parts[0] === 'files' && parts.length === 2) {
        const file = await downloadFile(context, parts[1]);
        return new NextResponse(new Uint8Array(file.bytes), {
          headers: {
            'Content-Type': file.mime,
            'Content-Disposition': `attachment; filename="${file.name}"`,
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; sandbox",
          },
        });
      }
      if (parts[0] === 'history' && parts.length === 2) {
        const db = await database();
        await itemAccess(context, parts[1], 'write', db);
        return ok(
          await db
            .collection('registryRevisions')
            .find({ schoolId: 'scott-local-demo', resourceId: parts[1] })
            .sort({ at: -1 })
            .limit(50)
            .project({ actorId: 0 })
            .toArray(),
        );
      }
    }
    if (req.method === 'POST') {
      if (
        parts[0] === 'uploads' &&
        parts.length === 3 &&
        (parts[1] === 'Item' || parts[1] === 'Submission')
      ) {
        // Authorize before consuming upload bytes or touching storage.
        await fileParent(context, parts[2], parts[1], await database(), undefined, true);
        return ok(
          await uploadFile(
            context,
            parts[2],
            parts[1],
            req.headers.get('x-file-name') ?? '',
            req.headers.get('content-type') ?? '',
            await fileBytes(req),
            key,
          ),
        );
      }
      const input = await jsonInput(req);
      if (path === 'items') return ok(await createItem(context, input, key));
      if (path === 'submissions') return ok(await createSubmission(context, input, key));
      if (path === 'policy') return ok(await updatePolicy(context, input, key));
      if (parts[0] === 'items' && parts.length === 2)
        return ok(await editItem(context, parts[1], input, key));
      if (parts[0] === 'items' && parts[2] === 'transition' && parts.length === 3)
        return ok(await transitionItem(context, parts[1], input, key));
      if (parts[0] === 'submissions' && parts.length === 2)
        return ok(await editSubmission(context, parts[1], input, key));
      if (parts[0] === 'submissions' && parts[2] === 'submit' && parts.length === 3)
        return ok(await editSubmission(context, parts[1], input, key, true));
      if (parts[0] === 'submissions' && parts[2] === 'review' && parts.length === 3)
        return ok(await reviewSubmission(context, parts[1], input, key));
      if (parts[0] === 'files' && parts.length === 3 && ['scan', 'unlink'].includes(parts[2]))
        return ok(await scanFile(context, parts[1], input, key, parts[2] === 'unlink'));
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
          'A submission already exists for this student. Open and revise your own work.',
        ),
        id,
      );
    return errorResponse(e, id);
  }
}
export const GET = handle;
export const POST = handle;
