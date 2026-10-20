import { NextResponse } from 'next/server';
import { readiness } from '@/server/db';
export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    await readiness();
    return NextResponse.json({ ok: true, service: 'erp', readiness: 'ready' });
  } catch {
    return NextResponse.json(
      { ok: false, service: 'erp', readiness: 'unavailable' },
      { status: 503 },
    );
  }
}
