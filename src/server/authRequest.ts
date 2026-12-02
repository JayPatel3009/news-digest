const ROUTING_PARAMS = ['...all', 'path'];

/**
 * A header collection from either the web Request API or a Node request.
 */
type HeaderSource = Headers | { get?: (name: string) => string | null } | Record<string, string | string[] | undefined>;

/**
 * Turns the path Vercel passes a function into the absolute URL Better Auth expects.
 * A rewrite may also hide the real path in a routing query parameter.
 *
 * @param url - `request.url`, which may be a path.
 * @param headers - Request headers used for the host and protocol.
 * @returns An absolute auth URL whose path is `/api/auth/...`.
 */
export function authRequestUrl(url: string, headers: HeaderSource): string {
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
 * Path and query Better Auth should see on a Node request.
 * Vercel may pass a relative path and a routing parameter instead of the browser path.
 *
 * @param url - `req.url` from the Node function.
 * @returns A path such as `/api/auth/sign-in/email`.
 */
export function authNodePath(url: string): string {
  const absolute = authRequestUrl(url, { host: 'localhost' });
  const parsed = new URL(absolute);
  return `${parsed.pathname}${parsed.search}`;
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
function headerValue(headers: HeaderSource, name: string): string {
  if (typeof (headers as { get?: unknown }).get === 'function') {
    const raw = (headers as Headers).get(name) ?? '';
    return raw.split(',')[0]?.trim() ?? '';
  }
  const record = headers as Record<string, string | string[] | undefined>;
  const raw = record[name] ?? record[name.toLowerCase()];
  const value = Array.isArray(raw) ? raw[0] ?? '' : raw ?? '';
  return value.split(',')[0]?.trim() ?? '';
}
