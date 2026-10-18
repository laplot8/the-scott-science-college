import { z } from 'zod';
// Shared schema policy: respect strict CSP without probing new Function.
// Imported only by validation consumers; public reading pages need no Zod bootstrap.
z.config({ jitless: true });
export * from 'zod';
