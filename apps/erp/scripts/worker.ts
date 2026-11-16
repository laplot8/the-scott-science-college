import dotenv from 'dotenv';
dotenv.config({ path: '.env.local', quiet: true });
const { dispatchResetMail, dispatchWelcomeMail } = await import('../src/server/identity/mail');
const { dispatchPendingInternal } = await import('../src/server/communications/delivery');
const { dispatchReport } = await import('../src/server/reports/worker');
const { connection } = await import('../src/server/db');
const watch = process.argv.includes('--watch');
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    stopping = true;
  });
try {
  let completed = 0;
  do {
    try {
      const didReset = await dispatchResetMail(),
        didWelcome = await dispatchWelcomeMail(),
        didInternal = await dispatchPendingInternal(),
        didReport = await dispatchReport();
      if (didReset || didWelcome || didInternal || didReport) {
        completed++;
        continue;
      }
    } catch {
      console.info(
        JSON.stringify({ event: 'erp.worker.unavailable', code: 'LOCAL_DEPENDENCY_UNAVAILABLE' }),
      );
    }
    if (!watch) break;
    await new Promise((r) => setTimeout(r, 1000));
  } while (!stopping);
  if (completed) console.log(`Local reset/internal/report worker completed ${completed} job(s).`);
} finally {
  await (await connection()).close();
}
