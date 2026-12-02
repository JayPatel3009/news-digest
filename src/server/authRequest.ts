const ROUTING_PARAMS = ['...all', 'path'];

/**
 * Turns the path Vercel passes a function into the absolute URL Better Auth expects.
 * A rewrite may also hide the real path in a routing query parameter.
 *
 * @param url - `request.url`, which may be a path.
 * @param headers - Request headers used for the host and protocol.
 * @returns An absolute auth URL whose path is `/api/auth/...`.
 */
export function authRequestUrl(url: string, headers: Headers): string {
  const host = headerValue(headers, 'x-forwarded-host') || headerValue(headers, 'host') || 'localhost';
  const proto = headerValue(headers, 'x-forwarded-proto')
    || (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
  const parsed = new URL(url, `${proto}://${host}`);
  const splat = routingSplat(parsed);
  const nested = splat ? `/api/auth/${splat.split('/').filter(Boolean).join('/')}` : '';
  const pathnameIsRouteFile = parsed.pathname.includes('[') || parsed.pathname === '/api/auth';
  if (nested && pathnameIsRouteFile) {
    parsed.pathname = nested;
  }
  for (const name of ROUTING_PARAMS) {
    parsed.searchParams.delete(name);
  }
  return parsed.toString();
}

/**
 * Reads the catch-all value Vercel appends when it routes `/api/auth/*`.
 *
 * @param url - Parsed request URL.
 * @returns The path under `/api/auth`, or null.
 */
function routingSplat(url: URL): string | null {
  for (const name of ROUTING_PARAMS) {
    const value = url.searchParams.get(name);
    if (value) {
      return value;
    }
  }
  return null;
}

/**
 * First value of a header that may contain a comma-separated list.
 *
 * @param headers - Request headers.
 * @param name - Header name.
 * @returns The first value, or an empty string.
 */
function headerValue(headers: Headers, name: string): string {
  const raw = headers.get(name) ?? '';
  return raw.split(',')[0]?.trim() ?? '';
}
