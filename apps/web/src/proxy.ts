import { NextResponse, type NextRequest } from 'next/server';

/** Old optimizer URLs must never reach previously cached consent-controlled bytes. */
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname !== '/_next/image') return NextResponse.next();
  return new NextResponse('This image is not available.', {
    status: 404,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}
export const config = { matcher: '/_next/image' };
