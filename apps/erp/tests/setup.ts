import dotenv from 'dotenv';
dotenv.config({ path: '.env.test.local', quiet: true, override: true });
// Explicit opt-in to the bounded deterministic adapter only in the isolated test runtime.
if (process.env.ERP_MODE === 'LOCAL_TEST') process.env.ERP_AI_LOCAL_ADAPTER = 'deterministic';
