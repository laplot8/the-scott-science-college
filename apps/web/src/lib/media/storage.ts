import 'server-only';
import { resolve } from 'node:path';
import { env } from '@/lib/env';

// A standalone server changes its working directory. Operators can pin the
// persistent media mount explicitly; approval/hash/realpath checks still apply.
export function mediaStorageRoot() {
  // Runtime storage is an operator-managed mount, never a build input.
  return resolve(
    /* turbopackIgnore: true */ env().MEDIA_ROOT ?? resolve(process.cwd(), '.local', 'media'),
  );
}
