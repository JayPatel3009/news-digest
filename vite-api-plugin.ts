import type { Plugin, Connect } from 'vite';
import { loadEnv } from 'vite';
import { assertServerKeys, handleDeepDive, handleHealth, handleNews, handleSummarise, readServerApiKeys } from './src/server/digestApi';
import { MAX_BODY_BYTES } from './src/server/requestLimits';
import { parseNewsPage, parseNewsPageSize } from './src/utils/digestCache';
import { INVALID_REQUEST_MESSAGE } from './src/utils/userFacingError';

function clientKey(req: Connect.IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(',')[0]?.trim().slice(0, 80) || 'local';
  }
  return req.socket?.remoteAddress || 'local';
}

function readJsonBody(
  req: Connect.IncomingMessage,
  onBody: (body: unknown, rejected?: boolean) => void | Promise<void>,
): void {
  let bodyStr = '';
  let rejected = false;
  req.on('data', (chunk: Buffer | string) => {
    if (rejected) {
      return;
    }
    bodyStr += chunk.toString();
    if (bodyStr.length > MAX_BODY_BYTES) {
      rejected = true;
      void onBody(undefined, true);
    }
  });
  req.on('end', () => {
    if (rejected) {
      return;
    }
    try {
      void onBody(JSON.parse(bodyStr) as unknown, false);
    } catch {
      void onBody(undefined, true);
    }
  });
}

/**
 * Serves `/api/*` inside `npm run dev` and `npm run preview` so keys stay on the server.
 * The dev and preview servers refuse to start when either key is missing.
 * `vite build` still runs, because the hosted build injects keys later.
 */
export function apiPlugin(): Plugin {
  let currentsApiKey = '';
  let geminiApiKey = '';

  const setupKeys = (mode: string) => {
    const env = loadEnv(mode, process.cwd(), '');
    if (env.ALLOW_INSECURE_TLS === 'true' || process.env.ALLOW_INSECURE_TLS === 'true') {
      process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
    }
    const keys = readServerApiKeys([env, process.env]);
    currentsApiKey = keys.currentsApiKey;
    geminiApiKey = keys.geminiApiKey;
    return keys;
  };

  const middlewareHandler: Connect.NextHandleFunction = (req, res, next) => {
    if (!req.url?.startsWith('/api/')) {
      return next();
    }

    const url = new URL(req.url, 'http://localhost');
    const send = (result: { status: number; body: unknown }) => {
      res.statusCode = result.status;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.end(JSON.stringify(result.body));
    };
    const key = clientKey(req);

    if (url.pathname === '/api/health' && req.method === 'GET') {
      send(handleHealth({ currentsApiKey, geminiApiKey }));
      return;
    }

    if (url.pathname === '/api/news' && req.method === 'GET') {
      const windowValue = url.searchParams.get('window');
      void handleNews(url.searchParams.get('query'), currentsApiKey, {
        page: parseNewsPage(url.searchParams.get('page')),
        pageSize: parseNewsPageSize(url.searchParams.get('pageSize')),
        windowDays: windowValue === null ? undefined : Number(windowValue),
        language: url.searchParams.get('language'),
        country: url.searchParams.get('country'),
        clientKey: key,
      }).then(send);
      return;
    }

    if (url.pathname === '/api/summarise' && req.method === 'POST') {
      readJsonBody(req, async (body, rejected) => {
        if (rejected) {
          send({ status: 400, body: { message: INVALID_REQUEST_MESSAGE } });
          return;
        }
        send(await handleSummarise(body, geminiApiKey, key));
      });
      return;
    }

    if (url.pathname === '/api/deep-dive' && req.method === 'POST') {
      readJsonBody(req, async (body, rejected) => {
        if (rejected) {
          send({ status: 400, body: { message: INVALID_REQUEST_MESSAGE } });
          return;
        }
        send(await handleDeepDive(body, geminiApiKey, key));
      });
      return;
    }

    next();
  };

  return {
    name: 'news-digest-api-server',
    configResolved(config) {
      setupKeys(config.mode);
    },
    configureServer(server) {
      assertServerKeys({ currentsApiKey, geminiApiKey });
      server.middlewares.use(middlewareHandler);
    },
    configurePreviewServer(server) {
      assertServerKeys({ currentsApiKey, geminiApiKey });
      server.middlewares.use(middlewareHandler);
    },
  };
}
