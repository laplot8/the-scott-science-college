import { setTimeout } from 'node:timers/promises';

export default async function waitForPreview() {
  const origin = process.env.SCOTT_REDESIGN_ORIGIN ?? 'http://127.0.0.1:3000';
  if (!['127.0.0.1', 'localhost'].includes(new URL(origin).hostname))
    throw new Error('Redesign checks require an explicit local preview.');
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${origin}/api/health`, { signal: AbortSignal.timeout(3000) });
      if (response.ok) return;
    } catch {
      /* The standalone helper may still be copying its static assets. */
    }
    await setTimeout(500);
  }
  throw new Error(
    `The local preview is not ready at ${origin}. Start the existing app before running browser checks.`,
  );
}
