import dotenv from 'dotenv';
dotenv.config({ path: '.env.local', quiet: true });
const { readiness, connection } = await import('../src/server/db');
try {
  await readiness();
  console.log(
    'ERP database credentials, replica set, migration and rollback transaction verified.',
  );
} finally {
  await (await connection()).close();
}
