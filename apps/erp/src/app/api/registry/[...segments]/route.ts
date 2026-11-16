import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError, errorResponse, jsonInput, requestId, requireOrigin } from '@/server/http';
import { checkCsrf, contextFromToken } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import {
  createRecord,
  updateRecord,
  listRecords,
  getRecord,
  enroll,
  transitionEnrollment,
  roster,
  enrollmentHistory,
  revisions,
  saveGuardian,
  guardians,
  updateGuardian,
  allocate,
  allocations,
  retireAllocation,
  accountChoices,
} from '@/server/registry/service';
import { previewStudents, template } from '@/server/registry/preview';
import {
  parseCsv,
  validateStudentRows,
  commitBulkStudentImport,
  getStudentCsvTemplate,
  type ValidatedStudentRow,
} from '@/server/registry/bulk';
import { registryManager } from '@/server/registry/store';
export const dynamic = 'force-dynamic';
async function handle(req: NextRequest, { params }: { params: Promise<{ segments: string[] }> }) {
  const request = requestId();
  try {
    const parts = (await params).segments,
      path = parts.join('/'),
      context = contextFromToken(req.cookies.get(cookieName())?.value),
      key = req.headers.get('idempotency-key') ?? '';
    const ok = (data: unknown, status = 200) =>
      NextResponse.json({ ok: true, data, requestId: request }, { status });
    if (req.method !== 'GET') {
      requireOrigin(req);
      checkCsrf(context, req.headers.get('x-csrf-token'));
    }
    if (path === 'records' && req.method === 'GET')
      return ok(await listRecords(context, Object.fromEntries(req.nextUrl.searchParams)));
    if (path === 'records' && req.method === 'POST')
      return ok(await createRecord(context, await jsonInput(req), key), 201);
    if (parts[0] === 'records' && parts.length === 2) {
      if (req.method === 'GET') return ok(await getRecord(context, parts[1]));
      if (req.method === 'PATCH')
        return ok(await updateRecord(context, parts[1], await jsonInput(req), key));
    }
    if (path === 'enrollments' && req.method === 'POST')
      return ok(await enroll(context, await jsonInput(req), key), 201);
    if (parts[0] === 'enrollments' && parts.length === 2 && req.method === 'PATCH')
      return ok(await transitionEnrollment(context, parts[1], await jsonInput(req), key));
    if (parts[0] === 'history' && parts.length === 2 && req.method === 'GET')
      return ok(await enrollmentHistory(context, parts[1]));
    if (parts[0] === 'revisions' && parts.length === 2 && req.method === 'GET')
      return ok(await revisions(context, parts[1]));
    if (path === 'roster' && req.method === 'GET')
      return ok(
        await roster(
          context,
          req.nextUrl.searchParams.get('sectionId') ?? '',
          req.nextUrl.searchParams.get('subjectId') ?? '',
          req.nextUrl.searchParams.get('date') ?? '',
        ),
      );
    if (path === 'allocations' && req.method === 'POST')
      return ok(await allocate(context, await jsonInput(req), key), 201);
    if (path === 'allocations' && req.method === 'GET') return ok(await allocations(context));
    if (parts[0] === 'allocations' && parts.length === 2 && req.method === 'PATCH')
      return ok(await retireAllocation(context, parts[1], await jsonInput(req), key));
    if (path === 'account-choices' && req.method === 'GET')
      return ok(await accountChoices(context));
    if (path === 'guardians' && req.method === 'POST')
      return ok(await saveGuardian(context, await jsonInput(req), key), 201);
    if (parts[0] === 'guardians' && parts.length === 2 && req.method === 'GET')
      return ok(await guardians(context, parts[1]));
    if (parts[0] === 'guardians' && parts.length === 2 && req.method === 'PATCH')
      return ok(await updateGuardian(context, parts[1], await jsonInput(req), key));
    if (path === 'preview' && req.method === 'POST')
      return ok(await previewStudents(context, await jsonInput(req)));
    if (path === 'template' && req.method === 'GET') {
      await registryManager(context);
      return new NextResponse(template, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="student-template.csv"',
        },
      });
    }
    if (path === 'bulk/template' && req.method === 'GET') {
      await registryManager(context);
      return new NextResponse(getStudentCsvTemplate(), {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="scott_student_onboarding_template.csv"',
        },
      });
    }
    if (path === 'bulk/validate' && req.method === 'POST') {
      await registryManager(context);
      const input = (await jsonInput(req)) as { csv?: string };
      const rawRows = parseCsv(input?.csv ?? '');
      return ok(validateStudentRows(rawRows));
    }
    if (path === 'bulk/commit' && req.method === 'POST') {
      const input = (await jsonInput(req)) as { rows?: ValidatedStudentRow[] };
      return ok(await commitBulkStudentImport(context, input?.rows ?? [], key), 201);
    }
    throw new AppError('NOT_FOUND', 404);
  } catch (error) {
    if (error instanceof ZodError)
      return errorResponse(
        new AppError('INVALID_INPUT', 400, error.issues[0]?.message ?? 'Check input.'),
        request,
      );
    if ((error as { code?: number }).code === 11000)
      return errorResponse(
        new AppError(
          'DUPLICATE_RECORD',
          409,
          'Identifier or operation already exists. No overwrite occurred.',
        ),
        request,
      );
    return errorResponse(error, request);
  }
}
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
