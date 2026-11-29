import { handleDeepDive, readServerApiKeys } from '../../src/server/digestApi';
import { clientKeyFromRequest, readLimitedJson, sendResult, type NodeResponse } from '../../src/server/functionHttp';
import { INVALID_REQUEST_MESSAGE } from '../../src/utils/userFacingError';

/**
 * Vercel Function for `POST /api/deep-dive`.
 *
 * @param request - JSON body with `article` and `questionType`.
 * @param response - Node response, when the runtime provides one.
 * @returns The Gemini answer, or a JSON error.
 */
export default async function handler(request: Request, response?: NodeResponse): Promise<Response | undefined> {
  if (request.method !== 'POST') {
    return sendResult({ status: 405, body: { message: 'Method not allowed' } }, response);
  }

  const parsed = await readLimitedJson(request);
  if (!parsed.ok) {
    return sendResult({ status: 400, body: { message: INVALID_REQUEST_MESSAGE } }, response);
  }

  const { geminiApiKey } = readServerApiKeys([process.env]);
  return sendResult(await handleDeepDive(parsed.body, geminiApiKey, clientKeyFromRequest(request)), response);
}
