import { handleNews, readServerApiKeys } from '../../src/server/digestApi';
import { clientKeyFromRequest, requestUrl, sendResult, type NodeResponse } from '../../src/server/functionHttp';
import { parseNewsPage, parseNewsPageSize } from '../../src/utils/digestCache';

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
  const { currentsApiKey } = readServerApiKeys([process.env]);
  const pageValue = url.searchParams.get('page');
  const pageSizeValue = url.searchParams.get('pageSize');
  const windowValue = url.searchParams.get('window');
  return sendResult(await handleNews(url.searchParams.get('query'), currentsApiKey, {
    page: parseNewsPage(pageValue),
    pageSize: parseNewsPageSize(pageSizeValue),
    windowDays: windowValue === null ? undefined : Number(windowValue),
    language: url.searchParams.get('language'),
    country: url.searchParams.get('country'),
    clientKey: clientKeyFromRequest(request),
  }), response);
}
