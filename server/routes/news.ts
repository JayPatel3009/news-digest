import { handleNews, readServerApiKeys } from '../../src/server/digestApi';
import { parseNewsPage, parseNewsPageSize } from '../../src/utils/digestCache';
import { requestUrl, sendResult, type NodeResponse } from '../../src/server/functionHttp';

/**
 * Vercel Function for `GET /api/news`.
 *
 * @param request - Incoming request. The `query` search parameter is required.
 * @param response - Node response, when the runtime provides one.
 * @returns Currents articles, or a JSON error.
 */
export default async function handler(request: Request, response?: NodeResponse): Promise<Response | undefined> {
  if (request.method !== 'GET') {
    return sendResult({ status: 405, body: { message: 'Method not allowed' } }, response);
  }

  const url = requestUrl(request);
  const query = url.searchParams.get('query');
  const page = parseNewsPage(url.searchParams.get('page'));
  const pageSize = parseNewsPageSize(url.searchParams.get('pageSize'));
  const { currentsApiKey } = readServerApiKeys([process.env]);
  return sendResult(await handleNews(query, currentsApiKey, page, pageSize), response);
}
