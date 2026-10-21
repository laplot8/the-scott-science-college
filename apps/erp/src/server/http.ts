import 'server-only';
import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { config } from './config';
export class AppError extends Error {
  constructor(
    public code: string,
    public status: number,
    message = code,
  ) {
    super(message);
  }
}
export function requestId() {
  return randomUUID();
}
export function logEvent(event: string, id: string, code?: string) {
  console.info(JSON.stringify({ event, requestId: id, code, at: new Date().toISOString() }));
}
export function errorResponse(error: unknown, id: string) {
  const known = error instanceof AppError;
  const status = known ? error.status : 503;
  const code = known ? error.code : 'SERVICE_UNAVAILABLE';
  logEvent('erp.request.failed', id, code);
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message: known ? error.message : 'Service temporarily unavailable. Try again.',
      },
      requestId: id,
    },
    { status, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
export function requireOrigin(request: Request) {
  if (
    request.headers.get('origin') !== config().ERP_APP_ORIGIN ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  )
    throw new AppError('ORIGIN_DENIED', 403);
}
export async function jsonInput(request: Request, maxBytes: 16384 | 32768 | 327680 = 16384) {
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    throw new AppError('JSON_REQUIRED', 415);
  const reader = request.body?.getReader();
  if (!reader) throw new AppError('INVALID_INPUT', 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new AppError('BODY_TOO_LARGE', 413);
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
  } catch {
    throw new AppError('INVALID_JSON', 400);
  }
}
