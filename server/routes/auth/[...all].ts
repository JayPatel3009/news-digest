import type { IncomingMessage, ServerResponse } from 'node:http';
import { toNodeHandler } from 'better-auth/node';
import { getAuth } from '../../../server/auth';
import { handleAuthRequest } from '../../../server/accountRoute';
import { authNodePath } from '../../../src/server/authRequest';
import { authRateRule } from '../../../src/server/authGate';
import { clientKeyFromRequest, requestUrl, sendWebResponse, type NodeResponse } from '../../../src/server/functionHttp';
import { allowRequest } from '../../../src/server/requestLimits';
import { ACCOUNT_RATE_LIMIT_MESSAGE, ACCOUNT_UNAVAILABLE_MESSAGE } from '../../../src/utils/userFacingError';

/**
 * Vercel passes a Node request. The web Request helper is for other adapters.
 *
 * @param request - Incoming request.
 * @param response - Node response, when the runtime provides one.
 * @returns True when both sides are the Node function API.
 */
function isNodeRequest(request: IncomingMessage | Request, response?: NodeResponse): request is IncomingMessage {
  const headers = (request as IncomingMessage).headers;
  return !!response
    && typeof response.end === 'function'
    && !!headers
    && typeof (headers as { get?: unknown }).get !== 'function';
}

/**
 * First forwarded address on a Node request.
 *
 * @param request - Node request.
 * @returns A short client key. This is not an identity.
 */
function nodeClientKey(request: IncomingMessage): string {
  const forwarded = request.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(',')[0]?.trim().slice(0, 80) || 'unknown';
  }
  return 'unknown';
}

/**
 * Writes a small JSON error on the Node response.
 *
 * @param response - Node response.
 * @param status - HTTP status.
 * @param message - Reader-facing sentence.
 */
function sendNodeJson(response: ServerResponse, status: number, message: string): void {
  response.statusCode = status;
  response.setHeader('content-type', 'application/json');
  response.end(JSON.stringify({ message }));
}

/**
 * Vercel Function for `/api/auth/*`.
 * Better Auth sets the session cookie. The browser only talks to this origin.
 *
 * @param request - Incoming request.
 * @param response - Node response, when the runtime provides one.
 * @returns The auth response, including `Set-Cookie` when a session starts.
 */
export default async function handler(
  request: IncomingMessage | Request,
  response?: NodeResponse,
): Promise<Response | undefined> {
  if (!isNodeRequest(request, response)) {
    const result = await handleAuthRequest(request, clientKeyFromRequest(request));
    return sendWebResponse(result, response);
  }

  const nodeResponse = response as ServerResponse;
  request.url = authNodePath(request.url || '/');
  try {
    const auth = getAuth();
    if (!auth) {
      sendNodeJson(nodeResponse, 503, ACCOUNT_UNAVAILABLE_MESSAGE);
      return;
    }
    const rule = authRateRule(requestUrl(request).pathname, request.method ?? 'GET');
    if (rule && !allowRequest(`${rule.bucket}:${nodeClientKey(request)}`, rule.limit)) {
      sendNodeJson(nodeResponse, 429, ACCOUNT_RATE_LIMIT_MESSAGE);
      return;
    }
    await toNodeHandler(auth)(request, nodeResponse);
  } catch (error) {
    console.error('auth request failed', error instanceof Error ? error.name : 'error');
    if (!nodeResponse.headersSent) {
      sendNodeJson(nodeResponse, 503, ACCOUNT_UNAVAILABLE_MESSAGE);
    }
  }
  return;
}
