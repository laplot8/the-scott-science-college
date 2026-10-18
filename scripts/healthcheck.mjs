const url = process.env.HEALTHCHECK_URL ?? 'http://localhost:3000/api/health';
try {
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) }),
    data = await response.json();
  if (!response.ok || !data.success || data.data?.database !== 'healthy')
    throw new Error('not healthy');
  console.log(
    JSON.stringify({
      status: response.status,
      app: data.data.app,
      database: data.data.database,
      requestId: data.requestId,
    }),
  );
} catch {
  console.error(JSON.stringify({ app: 'unavailable', code: 'HEALTHCHECK_FAILED' }));
  process.exitCode = 1;
}
