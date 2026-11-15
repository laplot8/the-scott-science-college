import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError, errorResponse, jsonInput, requireOrigin, requestId } from '@/server/http';
import { contextFromToken, checkCsrf } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import { requireFinancialWorkspace } from '@/server/identity/policy';
import {
  payrollView,
  proposeContract,
  proposeSalaryAdjustment,
  reviewSalaryProposal,
  preparePayroll,
  transitionPayroll,
  reviewPayroll,
  payPayroll,
  payslip,
} from '@/server/payroll/service';
import {
  replacementView,
  assignReplacement,
  replacementTransition,
} from '@/server/payroll/replacements';
import {
  expenseView,
  proposeExpense,
  proposeExpenseReversal,
  reviewExpense,
  payExpense,
  financialSummary,
} from '@/server/payroll/expenses';
import {
  uploadExpenseFile,
  expenseFileRows,
  scanExpenseFile,
  downloadExpenseFile,
  fileBytes,
} from '@/server/payroll/files';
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
    const download = (body: string | Uint8Array, name: string, mime: string) =>
      new NextResponse(typeof body === 'string' ? body : new Uint8Array(body), {
        headers: {
          'Content-Type': mime,
          'Content-Disposition': `attachment; filename="${name}"`,
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "sandbox; default-src 'none'",
        },
      });
    // Replacement teaching has its own non-financial DTO and record permissions.
    if (p[0] !== 'replacements') await requireFinancialWorkspace(context);
    if (req.method === 'GET') {
      if (path === 'view')
        return ok(await payrollView(context, Object.fromEntries(req.nextUrl.searchParams)));
      if (path === 'replacements')
        return ok(await replacementView(context, Object.fromEntries(req.nextUrl.searchParams)));
      if (path === 'expenses') return ok(await expenseView(context));
      if (path === 'summary')
        return ok(await financialSummary(context, Object.fromEntries(req.nextUrl.searchParams)));
      if (p.length === 2 && p[0] === 'payslips')
        return download(
          await payslip(context, p[1]),
          'payslip.txt',
          'text/plain; charset=utf-8',
        );
      if (p.length === 3 && p[0] === 'expenses' && p[2] === 'files')
        return ok(await expenseFileRows(context, p[1]));
      if (p.length === 2 && p[0] === 'files') {
        const f = await downloadExpenseFile(context, p[1]);
        return download(f.bytes, f.name, f.mime);
      }
    } else {
      requireOrigin(req);
      checkCsrf(context, req.headers.get('x-csrf-token'));
      if (p.length === 3 && p[0] === 'expenses' && p[2] === 'files')
        return ok(
          await uploadExpenseFile(
            context,
            p[1],
            req.headers.get('x-file-name') ?? '',
            req.headers.get('content-type') ?? '',
            await fileBytes(req),
            key,
          ),
        );
      const v = await jsonInput(req);
      if (path === 'contracts') return ok(await proposeContract(context, v, key));
      if (path === 'adjustments') return ok(await proposeSalaryAdjustment(context, v, key));
      if (path === 'runs') return ok(await preparePayroll(context, v, key));
      if (path === 'replacements') return ok(await assignReplacement(context, v, key));
      if (path === 'expenses') return ok(await proposeExpense(context, v, key));
      if (p.length === 3) {
        if (p[0] === 'proposals' && p[2] === 'review')
          return ok(await reviewSalaryProposal(context, p[1], v, key));
        if (p[0] === 'runs') {
          if (p[2] === 'review') return ok(await reviewPayroll(context, p[1], v, key));
          if (p[2] === 'pay') return ok(await payPayroll(context, p[1], v, key));
          if (['refresh', 'submit', 'void'].includes(p[2]))
            return ok(
              await transitionPayroll(context, p[1], p[2] as 'refresh' | 'submit' | 'void', v, key),
            );
        }
        if (p[0] === 'replacements' && ['claim', 'verify', 'cancel'].includes(p[2]))
          return ok(
            await replacementTransition(
              context,
              p[1],
              p[2] as 'claim' | 'verify' | 'cancel',
              v,
              key,
            ),
          );
        if (p[0] === 'expenses') {
          if (p[2] === 'review') return ok(await reviewExpense(context, p[1], v, key));
          if (p[2] === 'pay') return ok(await payExpense(context, p[1], v, key));
          if (p[2] === 'reverse') return ok(await proposeExpenseReversal(context, p[1], v, key));
        }
        if (p[0] === 'files' && ['scan', 'unlink'].includes(p[2]))
          return ok(await scanExpenseFile(context, p[1], v, key, p[2] === 'unlink'));
      }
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
          'This employee period, bonus, payment reference or reversal is already recorded.',
        ),
        id,
      );
    return errorResponse(e, id);
  }
}
export const GET = handle;
export const POST = handle;
