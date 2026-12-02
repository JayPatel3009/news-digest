// server/routes/auth/[...all].ts
import { toNodeHandler } from "better-auth/node";

// server/auth.ts
import { Pool, neonConfig } from "@neondatabase/serverless";
import { betterAuth } from "better-auth";
import ws from "ws";
neonConfig.webSocketConstructor = ws;
var PRODUCTION_ORIGIN = "https://compilednews.vercel.app";
var pool = null;
var authInstance = null;
function authConfig(database) {
  return {
    appName: "The Daily Digest",
    baseURL: {
      allowedHosts: ["localhost", "127.0.0.1", "compilednews.vercel.app", "*.vercel.app"],
      fallback: PRODUCTION_ORIGIN,
      protocol: "auto"
    },
    secret: process.env.BETTER_AUTH_SECRET,
    database,
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      autoSignIn: true,
      minPasswordLength: 8,
      maxPasswordLength: 128
    },
    session: {
      cookieCache: { enabled: true, maxAge: 5 * 60 }
    },
    trustedOrigins: [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      PRODUCTION_ORIGIN,
      "https://*.vercel.app"
    ],
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 30,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 60, max: 5 }
      }
    },
    advanced: {
      trustedProxyHeaders: true
    }
  };
}
function getPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    return null;
  }
  if (!pool) {
    pool = new Pool({ connectionString, max: 1 });
  }
  return pool;
}
function getAuth() {
  const database = getPool();
  if (!database) {
    return null;
  }
  if (!authInstance) {
    authInstance = betterAuth(authConfig(database));
  }
  return authInstance;
}

// src/server/requestLimits.ts
var NEWS_CACHE_TTL_MS = 5 * 60 * 1e3;
var AUTH_SIGNUP_RATE_LIMIT = 5;
var AUTH_SIGNIN_RATE_LIMIT = 10;
var RATE_WINDOW_MS = 6e4;
var buckets = /* @__PURE__ */ new Map();
function allowRequest(bucket, limit, now = Date.now()) {
  const current = buckets.get(bucket);
  if (!current || now >= current.resetAt) {
    buckets.set(bucket, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (current.count >= limit) {
    return false;
  }
  current.count += 1;
  return true;
}

// src/server/authGate.ts
function authRateRule(pathname, method) {
  if (method !== "POST") {
    return null;
  }
  if (pathname.endsWith("/sign-up/email")) {
    return { bucket: "auth:sign-up", limit: AUTH_SIGNUP_RATE_LIMIT };
  }
  if (pathname.endsWith("/sign-in/email")) {
    return { bucket: "auth:sign-in", limit: AUTH_SIGNIN_RATE_LIMIT };
  }
  return null;
}

// src/utils/userFacingError.ts
var ACCOUNT_UNAVAILABLE_MESSAGE = "Accounts are not available right now.";
var ACCOUNT_RATE_LIMIT_MESSAGE = "Too many account attempts. Please try again in a minute.";

// src/server/authRequest.ts
var ROUTING_PARAMS = ["...all", "path"];
function authRequestUrl(url, headers) {
  const host = headerValue(headers, "x-forwarded-host") || headerValue(headers, "host") || "localhost";
  const proto = headerValue(headers, "x-forwarded-proto") || (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
  const parsed = new URL(url, `${proto}://${host}`);
  const splat = routingSplat(parsed);
  const nested = splat ? `/api/auth/${splat.split("/").filter(Boolean).join("/")}` : "";
  const pathnameIsRouteFile = parsed.pathname.includes("[") || parsed.pathname === "/api/auth";
  if (nested && pathnameIsRouteFile) {
    parsed.pathname = nested;
  }
  for (const name of ROUTING_PARAMS) {
    parsed.searchParams.delete(name);
  }
  return parsed.toString();
}
function authNodePath(url) {
  const absolute = authRequestUrl(url, { host: "localhost" });
  const parsed = new URL(absolute);
  return `${parsed.pathname}${parsed.search}`;
}
function routingSplat(url) {
  for (const name of ROUTING_PARAMS) {
    const value = url.searchParams.get(name);
    if (value) {
      return value;
    }
  }
  return null;
}
function headerValue(headers, name) {
  if (typeof headers.get === "function") {
    const raw2 = headers.get(name) ?? "";
    return raw2.split(",")[0]?.trim() ?? "";
  }
  const record = headers;
  const raw = record[name] ?? record[name.toLowerCase()];
  const value = Array.isArray(raw) ? raw[0] ?? "" : raw ?? "";
  return value.split(",")[0]?.trim() ?? "";
}

// server/neonShelf.ts
import { neon } from "@neondatabase/serverless";

// server/accountRoute.ts
async function handleAuthRequest(request, clientKey) {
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
    console.error("auth request failed", error instanceof Error ? error.name : "error");
    return Response.json({ message: ACCOUNT_UNAVAILABLE_MESSAGE }, { status: 503 });
  }
}

// src/server/digestApi.ts
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";

// src/utils/mapCurrentsNews.ts
var DAY_MS = 24 * 60 * 60 * 1e3;

// src/server/digestApi.ts
var digestResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    executiveSummary: {
      type: SchemaType.STRING,
      description: "A 2-3 sentence executive briefing of the most important developments across the provided articles."
    },
    items: {
      type: SchemaType.ARRAY,
      description: "Ranked list of articles scored by importance.",
      items: {
        type: SchemaType.OBJECT,
        properties: {
          articleId: {
            type: SchemaType.STRING,
            description: "The exact ID of the article being evaluated."
          },
          relevanceScore: {
            type: SchemaType.NUMBER,
            description: "Importance score from 0 to 100 where 100 is most critical."
          },
          aiReason: {
            type: SchemaType.STRING,
            description: "One concise sentence explaining why this story matters to a general reader."
          }
        },
        required: ["articleId", "relevanceScore", "aiReason"]
      }
    }
  },
  required: ["executiveSummary", "items"]
};

// src/server/functionHttp.ts
function requestUrl(request) {
  const raw = request.url || "/";
  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    return new URL(raw);
  }
  return new URL(raw, "https://localhost");
}
function clientKeyFromRequest(request) {
  const forwarded = request.headers?.get?.("x-forwarded-for");
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0]?.trim().slice(0, 80) || "unknown";
  }
  const realIp = request.headers?.get?.("x-real-ip");
  if (typeof realIp === "string" && realIp.trim()) {
    return realIp.trim().slice(0, 80);
  }
  return "unknown";
}
async function sendWebResponse(web, response) {
  if (!response || typeof response.end !== "function") {
    return web;
  }
  response.statusCode = web.status;
  const cookies = typeof web.headers.getSetCookie === "function" ? web.headers.getSetCookie() : [];
  web.headers.forEach((value, key) => {
    if (key.toLowerCase() === "set-cookie") {
      return;
    }
    response.setHeader(key, value);
  });
  if (cookies.length > 0) {
    response.setHeader("set-cookie", cookies);
  }
  response.end(await web.text());
  return void 0;
}

// server/routes/auth/[...all].ts
function isNodeRequest(request, response) {
  const headers = request.headers;
  return !!response && typeof response.end === "function" && !!headers && typeof headers.get !== "function";
}
function nodeClientKey(request) {
  const forwarded = request.headers["x-forwarded-for"];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (typeof raw === "string" && raw.trim()) {
    return raw.split(",")[0]?.trim().slice(0, 80) || "unknown";
  }
  return "unknown";
}
function sendNodeJson(response, status, message) {
  response.statusCode = status;
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify({ message }));
}
async function handler(request, response) {
  if (!isNodeRequest(request, response)) {
    const result = await handleAuthRequest(request, clientKeyFromRequest(request));
    return sendWebResponse(result, response);
  }
  const nodeResponse = response;
  request.url = authNodePath(request.url || "/");
  try {
    const auth = getAuth();
    if (!auth) {
      sendNodeJson(nodeResponse, 503, ACCOUNT_UNAVAILABLE_MESSAGE);
      return;
    }
    const rule = authRateRule(requestUrl(request).pathname, request.method ?? "GET");
    if (rule && !allowRequest(`${rule.bucket}:${nodeClientKey(request)}`, rule.limit)) {
      sendNodeJson(nodeResponse, 429, ACCOUNT_RATE_LIMIT_MESSAGE);
      return;
    }
    await toNodeHandler(auth)(request, nodeResponse);
  } catch (error) {
    console.error("auth request failed", error instanceof Error ? error.name : "error");
    if (!nodeResponse.headersSent) {
      sendNodeJson(nodeResponse, 503, ACCOUNT_UNAVAILABLE_MESSAGE);
    }
  }
  return;
}
export {
  handler as default
};
