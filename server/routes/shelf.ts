import { handleAccountRequest } from '../../server/accountRoute';
import { clientKeyFromRequest, readLimitedJson, sendResult, type NodeResponse } from '../../src/server/functionHttp';
import { SHELF_MAX_BYTES } from '../../src/server/requestLimits';
import { INVALID_REQUEST_MESSAGE } from '../../src/utils/userFacingError';

/**
 * Vercel Function for `/api/shelf`.
 * GET reads the signed-in shelf, PUT saves it, and POST copies this browser once.
 *
 * @param request - Incoming request.
 * @param response - Node response, when the runtime provides one.
 * @returns The shelf JSON, or an error.
 */
export default async function handler(request: Request, response?: NodeResponse): Promise<Response | undefined> {
  const method = request.method || 'GET';
  if (method !== 'GET' && method !== 'PUT' && method !== 'POST') {
    return sendResult({ status: 405, body: { message: 'Method not allowed' } }, response);
  }
  let body: unknown;
  if (method !== 'GET') {
    const parsed = await readShelfBody(request);
    if (!parsed.ok) {
      return sendResult({ status: 400, body: { message: INVALID_REQUEST_MESSAGE } }, response);
    }
    body = parsed.body;
  }
  return sendResult(
    await handleAccountRequest(method, request.headers, body, clientKeyFromRequest(request)),
    response,
  );
}

async function readShelfBody(request: Request): Promise<{ ok: true; body: unknown } | { ok: false }> {
    const parsed = await readLimitedJson(request, SHELF_MAX_BYTES);
  if (!parsed.ok) {
    return { ok: false };
  }
  try {
    if (JSON.stringify(parsed.body).length > SHELF_MAX_BYTES) {
      return { ok: false };
    }
  } catch {
    return { ok: false };
  }
  return { ok: true, body: parsed.body };
}
