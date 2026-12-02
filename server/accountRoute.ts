import { authRateRule } from '../src/server/authGate';
import { allowRequest, SHELF_RATE_LIMIT } from '../src/server/requestLimits';
import type { JsonResult } from '../src/server/digestApi';
import { handleShelfHttp } from '../src/server/shelfApi';
import {
  ACCOUNT_RATE_LIMIT_MESSAGE,
  ACCOUNT_UNAVAILABLE_MESSAGE,
} from '../src/utils/userFacingError';
import { getAuth } from './auth';
import { authRequestUrl } from '../src/server/authRequest';
import { neonShelfStore, shelfDatabaseReady } from './neonShelf';

/**
 * Session user id from the Better Auth cookie, or null when signed out.
 *
 * @param headers - Incoming request headers.
 * @returns The user id, or null.
 */
export async function sessionUserId(headers: Headers): Promise<string | null> {
  const auth = getAuth();
  if (!auth) {
    return null;
  }
  const session = await auth.api.getSession({ headers });
  const userId = session?.user?.id;
  return typeof userId === 'string' && userId.length > 0 ? userId : null;
}

/**
 * Reads or writes the signed-in reader's shelf.
 *
 * @param method - GET, PUT, or POST.
 * @param headers - Request headers, including the session cookie.
 * @param body - Parsed JSON for writes.
 * @param clientKey - Rate-limit bucket. This is not the user id.
 * @returns A JSON result. Missing configuration is a 503 that does not name the setting.
 */
export async function handleAccountRequest(
  method: string,
  headers: Headers,
  body: unknown,
  clientKey: string,
): Promise<JsonResult> {
  if (!shelfDatabaseReady()) {
    return { status: 503, body: { message: ACCOUNT_UNAVAILABLE_MESSAGE } };
  }
  if (!allowRequest(`shelf:${clientKey}`, SHELF_RATE_LIMIT)) {
    return { status: 429, body: { message: ACCOUNT_RATE_LIMIT_MESSAGE } };
  }
  const store = neonShelfStore();
  if (!store) {
    return { status: 503, body: { message: ACCOUNT_UNAVAILABLE_MESSAGE } };
  }
  let userId: string | null;
  try {
    userId = await sessionUserId(headers);
  } catch (error) {
    console.error('session lookup failed', error instanceof Error ? error.name : 'error');
    return { status: 503, body: { message: ACCOUNT_UNAVAILABLE_MESSAGE } };
  }
  try {
    return await handleShelfHttp(method, userId ?? '', body, store);
  } catch (error) {
    console.error('shelf request failed', error instanceof Error ? error.name : 'error');
    return { status: 503, body: { message: ACCOUNT_UNAVAILABLE_MESSAGE } };
  }
}

/**
 * Forwards a password or session request to Better Auth after the local rate limit.
 *
 * @param request - Incoming request.
 * @param clientKey - Rate-limit bucket.
 * @returns The auth response, or a JSON error response.
 */
export async function handleAuthRequest(request: Request, clientKey: string): Promise<Response> {
  if (!getAuth()) {
    return Response.json({ message: ACCOUNT_UNAVAILABLE_MESSAGE }, { status: 503 });
  }
  const url = new URL(authRequestUrl(request.url, request.headers));
  const rule = authRateRule(url.pathname, request.method);
  if (rule && !allowRequest(`${rule.bucket}:${clientKey}`, rule.limit)) {
    return Response.json({ message: ACCOUNT_RATE_LIMIT_MESSAGE }, { status: 429 });
  }
  try {
    const auth = getAuth();
    if (!auth) {
      return Response.json({ message: ACCOUNT_UNAVAILABLE_MESSAGE }, { status: 503 });
    }
    const forwarded = url.toString() === request.url ? request : new Request(url, request);
    return await auth.handler(forwarded);
  } catch (error) {
    console.error('auth request failed', error instanceof Error ? error.name : 'error');
    return Response.json({ message: ACCOUNT_UNAVAILABLE_MESSAGE }, { status: 503 });
  }
}
