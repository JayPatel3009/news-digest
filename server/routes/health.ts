import { handleHealth, readServerApiKeys } from '../../src/server/digestApi';
import { sendResult, type NodeResponse } from '../../src/server/functionHttp';

/**
 * Vercel Function for `GET /api/health`.
 * It checks that the server keys exist and does not call Currents or Gemini.
 *
 * @param request - Incoming request.
 * @param response - Node response, when the runtime provides one.
 * @returns `{ status: "ok" }` or `{ status: "not_configured" }`.
 */
export default async function handler(request: Request, response?: NodeResponse): Promise<Response | undefined> {
  if (request.method !== 'GET') {
    return sendResult({ status: 405, body: { message: 'Method not allowed' } }, response);
  }

  return sendResult(handleHealth(readServerApiKeys([process.env])), response);
}
