import { handleAuthRequest } from '../../../server/accountRoute';
import { clientKeyFromRequest, sendWebResponse, type NodeResponse } from '../../../src/server/functionHttp';

/**
 * Vercel Function for `/api/auth/*`.
 * Better Auth sets the session cookie. The browser only talks to this origin.
 *
 * @param request - Incoming request.
 * @param response - Node response, when the runtime provides one.
 * @returns The auth response, including `Set-Cookie` when a session starts.
 */
export default async function handler(request: Request, response?: NodeResponse): Promise<Response | undefined> {
  const result = await handleAuthRequest(request, clientKeyFromRequest(request));
  return sendWebResponse(result, response);
}
