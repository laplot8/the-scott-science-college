export function indexingOriginAllowed(environment: string, enabled: boolean, appUrl: string) {
  const url = new URL(appUrl);
  return (
    environment === 'production' &&
    enabled &&
    url.protocol === 'https:' &&
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  );
}
