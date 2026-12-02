import { jsonResponse, type JsonResult } from './digestApi';
import { MAX_BODY_BYTES } from './requestLimits';

/**
 * Node-style response object used by some Vercel Function adapters.
 */
export interface NodeResponse {
  statusCode: number;
  setHeader: (name: string, value: string | readonly string[]) => void;
  end: (body: string) => void;
}

/**
 * Resolves a request URL when the runtime passes either an absolute URL or a path.
 *
 * @param request - Request-like object with a `url` field.
 * @returns A URL whose search params can be read.
 */
export function requestUrl(request: { url?: string }): URL {
  const raw = request.url || '/';
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    return new URL(raw);
  }
  return new URL(raw, 'https://localhost');
}

/**
 * A JSON body that was small enough to parse, or a rejection status.
 */
export type ReadBodyResult =
  | { ok: true; body: unknown }
  | { ok: false; status: 400 };

/**
 * Reads a JSON body and rejects payloads over the digest size cap.
 * Invalid JSON is a 400, not a server failure.
 *
 * @param request - Incoming request.
 * @returns The parsed value, or a 400 result.
 */
export async function readLimitedJson(request: Request, maxBytes = MAX_BODY_BYTES): Promise<ReadBodyResult> {
  try {
    const text = await readBodyText(request, maxBytes);
    if (text.length > maxBytes) {
      return { ok: false, status: 400 };
    }
    return { ok: true, body: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, status: 400 };
  }
}

/**
 * Uses the first forwarded address as the rate-limit key.
 *
 * @param request - Incoming request.
 * @returns A short client key. This is not an identity.
 */
export function clientKeyFromRequest(request: { headers?: { get?: (name: string) => string | null } }): string {
  const forwarded = request.headers?.get?.('x-forwarded-for');
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0]?.trim().slice(0, 80) || 'unknown';
  }
  const realIp = request.headers?.get?.('x-real-ip');
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim().slice(0, 80);
  }
  return 'unknown';
}

async function readBodyText(request: Request, maxBytes: number): Promise<string> {
  if (typeof request.text === 'function') {
    const text = await request.text();
    return text.length > maxBytes ? text.slice(0, maxBytes + 1) : text;
  }

  const decoder = new TextDecoder();
  let text = '';
  const stream = request as unknown as AsyncIterable<Uint8Array | string>;
  for await (const chunk of stream) {
    text += typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });
    if (text.length > maxBytes) {
      return text;
    }
  }
  return text;
}

/**
 * Sends a handler result through the Node response, or as a Web `Response`.
 *
 * @param result - Status and JSON body.
 * @param response - Node response, when the runtime provides one.
 * @returns A `Response` for Web runtimes, otherwise nothing.
 */
export function sendResult(result: JsonResult, response?: NodeResponse): Response | undefined {
  if (response && typeof response.end === 'function') {
    response.statusCode = result.status;
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify(result.body));
    return undefined;
  }
  return jsonResponse(result);
}

/**
 * Sends a Web Response, including every `Set-Cookie`, through the Node adapter.
 *
 * @param web - Response from Better Auth or another handler.
 * @param response - Node response, when the runtime provides one.
 * @returns The same response for Web runtimes, otherwise nothing.
 */
export async function sendWebResponse(web: Response, response?: NodeResponse): Promise<Response | undefined> {
  if (!response || typeof response.end !== 'function') {
    return web;
  }
  response.statusCode = web.status;
  const cookies = typeof web.headers.getSetCookie === 'function' ? web.headers.getSetCookie() : [];
  web.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'set-cookie') {
      return;
    }
    response.setHeader(key, value);
  });
  if (cookies.length > 0) {
    response.setHeader('set-cookie', cookies);
  }
  response.end(await web.text());
  return undefined;
}
