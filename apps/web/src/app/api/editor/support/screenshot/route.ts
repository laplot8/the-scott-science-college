import { z } from '@/lib/validation/runtime';
import { endpoint } from '@/lib/http';
import { requirePrivateAccess } from '@/lib/auth/session';
import { SupportTicket } from '@/models';
import { PrivateAccessAudit } from '@/models/private-submissions';
import { AppError } from '@/lib/errors';
export const GET = endpoint(async (request) => {
  const actor = await requirePrivateAccess('support');
  const reference = z
    .string()
    .regex(/^TKT-[a-f0-9-]{36}$/)
    .parse(new URL(request.url).searchParams.get('reference'));
  const row = await SupportTicket.findOne({ reference, contractVersion: 2 }).select('+screenshot');
  const screenshot = row?.get('screenshot') as { bytes: Buffer } | undefined;
  if (!row || !screenshot) throw new AppError('NOT_FOUND', 404, 'Screenshot not found.');
  await PrivateAccessAudit.create({
    actorId: actor._id,
    reference,
    action: 'support-screenshot-download',
  });
  return new Response(new Uint8Array(screenshot.bytes), {
    headers: {
      'Content-Type': 'image/png',
      'Content-Disposition': 'attachment; filename="screenshot.png"',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "sandbox; default-src 'none'",
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
});
