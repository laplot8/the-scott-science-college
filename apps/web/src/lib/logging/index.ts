// Allowlist only operational metadata: never log request bodies, email addresses, tokens or raw errors.
export function logEvent(
  event: string,
  metadata: { requestId?: string; code?: string; status?: number } = {},
) {
  console.info(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      event: /^[a-z_][a-z0-9_]{0,79}$/.test(event) ? event : 'operational_event',
      ...(typeof metadata.requestId === 'string' && /^[a-f0-9-]{36}$/.test(metadata.requestId)
        ? { requestId: metadata.requestId }
        : {}),
      ...(typeof metadata.code === 'string' && /^[A-Z_]{1,80}$/.test(metadata.code)
        ? { code: metadata.code }
        : {}),
      ...(typeof metadata.status === 'number' &&
      Number.isInteger(metadata.status) &&
      metadata.status >= 100 &&
      metadata.status <= 599
        ? { status: metadata.status }
        : {}),
    }),
  );
}
