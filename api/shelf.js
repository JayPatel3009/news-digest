// src/server/requestLimits.ts
var MAX_BODY_BYTES = 48e3;
var NEWS_CACHE_TTL_MS = 5 * 60 * 1e3;
var SHELF_RATE_LIMIT = 60;
var SHELF_MAX_BYTES = 12e4;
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

// src/utils/readerPreferences.ts
var PREFERENCES_KEY = "reader_preferences";
var AUDIO_RATES = [1, 1.25, 1.5];
var MAX_SOURCE_PREFS = 40;
var MAX_TOPIC_LABEL = 80;
var MAX_CUSTOM_TOPICS = 20;
var MAX_BOOKMARKS = 100;
function defaultPreferences() {
  return {
    windowDays: 7,
    language: "en",
    country: "any",
    mutedSources: [],
    audioRate: 1,
    audioVoiceURI: "",
    audioScope: "top5"
  };
}
function readPreferences(storage) {
  const defaults = defaultPreferences();
  if (!storage) {
    return defaults;
  }
  try {
    const raw = storage.getItem(PREFERENCES_KEY);
    if (!raw) {
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return defaults;
    }
    const record = parsed;
    return {
      windowDays: record.windowDays === 1 || record.windowDays === 3 || record.windowDays === 7 ? record.windowDays : defaults.windowDays,
      language: isLanguage(record.language) ? record.language : defaults.language,
      country: isCountry(record.country) ? record.country : defaults.country,
      mutedSources: stringList(record.mutedSources),
      audioRate: AUDIO_RATES.find((rate) => rate === record.audioRate) ?? defaults.audioRate,
      audioVoiceURI: typeof record.audioVoiceURI === "string" ? record.audioVoiceURI.slice(0, 200) : "",
      audioScope: record.audioScope === "full" ? "full" : "top5"
    };
  } catch {
    return defaults;
  }
}
function cleanTopicLabel(label) {
  const trimmed = [...label.trim()].filter((char) => char.charCodeAt(0) >= 32).join("");
  if (!trimmed || trimmed.length > MAX_TOPIC_LABEL) {
    return null;
  }
  return trimmed;
}
function stringList(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item) => typeof item === "string" && item.trim().length > 0).map((item) => item.trim().slice(0, 80)).slice(0, MAX_SOURCE_PREFS);
}
function isLanguage(value) {
  return value === "en" || value === "es" || value === "fr" || value === "de" || value === "hi" || value === "pt" || value === "ja" || value === "zh";
}
function isCountry(value) {
  return value === "any" || value === "us" || value === "gb" || value === "au" || value === "nz" || value === "ca" || value === "in";
}

// src/utils/sanitizeUrl.ts
function sanitizeUrl(url) {
  if (!url || typeof url !== "string") {
    return null;
  }
  const trimmed = url.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

// src/utils/accountShelf.ts
var MAX_PREVIOUS_URLS = 50;
function emptyShelf() {
  return {
    preferences: syncedPreferences(readPreferences(void 0)),
    customTopics: [],
    bookmarks: [],
    layout: "classic",
    previousUrls: [],
    importedLocal: false
  };
}
function syncedPreferences(preferences) {
  return {
    windowDays: preferences.windowDays,
    language: preferences.language,
    country: preferences.country,
    mutedSources: preferences.mutedSources,
    audioRate: preferences.audioRate,
    audioScope: preferences.audioScope
  };
}
function parseAccountShelf(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const record = value;
  const preferences = readPreferences({
    getItem: () => JSON.stringify(record.preferences ?? {})
  });
  return {
    preferences: syncedPreferences(preferences),
    customTopics: parseCustomTopics(record.customTopics),
    bookmarks: parseBookmarks(record.bookmarks),
    layout: record.layout === "newsprint" ? "newsprint" : record.layout === "classic" ? "classic" : "classic",
    previousUrls: parsePreviousUrls(record.previousUrls),
    importedLocal: record.importedLocal === true
  };
}
function mergeImportedShelf(existing, incoming) {
  if (existing?.importedLocal) {
    return existing;
  }
  const base = existing ?? emptyShelf();
  const hasRow = existing !== null;
  const bookmarkIds = new Set(base.bookmarks.map((article) => article.id));
  const bookmarks = [...base.bookmarks];
  for (const article of incoming.bookmarks) {
    if (bookmarkIds.has(article.id)) {
      continue;
    }
    bookmarks.push(article);
  }
  const topicLabels = new Set(base.customTopics.map((topic) => topic.label.toLowerCase()));
  const customTopics = [...base.customTopics];
  for (const topic of incoming.customTopics) {
    if (topicLabels.has(topic.label.toLowerCase())) {
      continue;
    }
    customTopics.push(topic);
  }
  return {
    preferences: hasRow ? base.preferences : incoming.preferences,
    customTopics: customTopics.slice(-MAX_CUSTOM_TOPICS),
    bookmarks: bookmarks.slice(-MAX_BOOKMARKS),
    layout: hasRow ? base.layout : incoming.layout,
    previousUrls: hasRow && base.previousUrls.length > 0 ? base.previousUrls : incoming.previousUrls,
    importedLocal: true
  };
}
function parseCustomTopics(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  const topics = [];
  for (const item of value) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const record = item;
    const label = typeof record.label === "string" ? cleanTopicLabel(record.label) : null;
    const id = shortText(record.id, 80);
    const query = shortText(record.query, 80);
    if (!label || !id || !query || typeof record.isActive !== "boolean") {
      continue;
    }
    topics.push({ id, label, query, isActive: record.isActive, isCustom: true });
  }
  return topics.slice(-MAX_CUSTOM_TOPICS);
}
function parseBookmarks(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  const articles = [];
  for (const item of value) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const record = item;
    const id = shortText(record.id, 80);
    const title = shortText(record.title, 300);
    const url = typeof record.url === "string" ? sanitizeUrl(record.url) : null;
    const sourceName = shortText(record.sourceName, 120);
    const publishedAt = shortText(record.publishedAt, 40);
    const topicId = shortText(record.topicId, 80);
    if (!id || !title || !url || !sourceName || !publishedAt || !topicId) {
      continue;
    }
    const description = record.description === null ? null : shortText(record.description, 2e3);
    if (record.description !== null && description === null) {
      continue;
    }
    articles.push({ id, title, description, url, sourceName, publishedAt, topicId });
  }
  return articles.slice(-MAX_BOOKMARKS);
}
function parsePreviousUrls(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  const urls = [];
  for (const item of value) {
    if (typeof item !== "string") {
      continue;
    }
    const url = sanitizeUrl(item);
    if (url) {
      urls.push(url);
    }
  }
  return urls.slice(0, MAX_PREVIOUS_URLS);
}
function shortText(value, max) {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) {
    return null;
  }
  return trimmed;
}

// src/utils/userFacingError.ts
var INVALID_REQUEST_MESSAGE = "That request could not be processed.";
var ACCOUNT_REQUIRED_MESSAGE = "Sign in to keep this briefing on your account.";
var ACCOUNT_UNAVAILABLE_MESSAGE = "Accounts are not available right now.";
var ACCOUNT_RATE_LIMIT_MESSAGE = "Too many account attempts. Please try again in a minute.";

// src/server/shelfApi.ts
async function handleShelfHttp(method, userId, body, store, allowed = true) {
  if (!allowed) {
    return { status: 429, body: { message: ACCOUNT_RATE_LIMIT_MESSAGE } };
  }
  if (!userId) {
    return { status: 401, body: { message: ACCOUNT_REQUIRED_MESSAGE } };
  }
  if (method === "GET") {
    const shelf = await store.read(userId) ?? emptyImportedFalse();
    return { status: 200, body: shelf };
  }
  if (method === "PUT") {
    const shelf = parseAccountShelf(body);
    if (!shelf) {
      return { status: 400, body: { message: INVALID_REQUEST_MESSAGE } };
    }
    await store.write(userId, shelf);
    const stored = await store.read(userId);
    return { status: 200, body: stored ?? shelf };
  }
  if (method === "POST") {
    const incoming = parseAccountShelf(body);
    if (!incoming) {
      return { status: 400, body: { message: INVALID_REQUEST_MESSAGE } };
    }
    const shelf = await store.importLocal(userId, incoming);
    return { status: 200, body: shelf };
  }
  return { status: 405, body: { message: "Method not allowed" } };
}
function emptyImportedFalse() {
  return {
    preferences: {
      windowDays: 7,
      language: "en",
      country: "any",
      mutedSources: [],
      audioRate: 1,
      audioScope: "top5"
    },
    customTopics: [],
    bookmarks: [],
    layout: "classic",
    previousUrls: [],
    importedLocal: false
  };
}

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

// server/neonShelf.ts
import { neon } from "@neondatabase/serverless";
var sqlClient = null;
function sql() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    return null;
  }
  if (!sqlClient) {
    sqlClient = neon(connectionString);
  }
  return sqlClient;
}
function shelfDatabaseReady() {
  return Boolean(process.env.DATABASE_URL);
}
function neonShelfStore() {
  const query = sql();
  if (!query) {
    return null;
  }
  const store = {
    read(userId) {
      return readShelf(query, userId);
    },
    async write(userId, shelf) {
      const current = await readShelf(query, userId);
      await upsert(query, userId, { ...shelf, importedLocal: current?.importedLocal ?? false });
    },
    async importLocal(userId, incoming) {
      const existing = await readShelf(query, userId);
      const merged = mergeImportedShelf(existing, incoming);
      await upsert(query, userId, merged);
      return merged;
    }
  };
  return store;
}
async function readShelf(query, userId) {
  const rows = await query.query(
    `SELECT preferences, custom_topics, bookmarks, layout, previous_urls, imported_local
     FROM reader_shelf WHERE user_id = $1`,
    [userId]
  );
  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }
  const first = rows[0];
  if (!first || typeof first !== "object" || Array.isArray(first)) {
    return null;
  }
  const row = first;
  return parseAccountShelf({
    preferences: row.preferences,
    customTopics: row.custom_topics,
    bookmarks: row.bookmarks,
    layout: row.layout,
    previousUrls: row.previous_urls,
    importedLocal: row.imported_local
  });
}
async function upsert(query, userId, shelf) {
  await query.query(
    `INSERT INTO reader_shelf (
       user_id, preferences, custom_topics, bookmarks, layout, previous_urls, imported_local, updated_at
     ) VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5, $6::jsonb, $7, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       preferences = EXCLUDED.preferences,
       custom_topics = EXCLUDED.custom_topics,
       bookmarks = EXCLUDED.bookmarks,
       layout = EXCLUDED.layout,
       previous_urls = EXCLUDED.previous_urls,
       imported_local = EXCLUDED.imported_local,
       updated_at = NOW()`,
    [
      userId,
      JSON.stringify(shelf.preferences),
      JSON.stringify(shelf.customTopics),
      JSON.stringify(shelf.bookmarks),
      shelf.layout,
      JSON.stringify(shelf.previousUrls),
      shelf.importedLocal
    ]
  );
}

// server/accountRoute.ts
async function sessionUserId(headers) {
  const auth = getAuth();
  if (!auth) {
    return null;
  }
  const session = await auth.api.getSession({ headers });
  const userId = session?.user?.id;
  return typeof userId === "string" && userId.length > 0 ? userId : null;
}
async function handleAccountRequest(method, headers, body, clientKey) {
  if (!shelfDatabaseReady()) {
    return { status: 503, body: { message: ACCOUNT_UNAVAILABLE_MESSAGE } };
  }
  if (!allowRequest(`shelf:${clientKey}`, SHELF_RATE_LIMIT)) {
    return { status: 429, body: { message: ACCOUNT_RATE_LIMIT_MESSAGE } };
  }
  const store = neonShelfStore();
  if (!store) {
    return { status: 503, body: { message: ACCOUNT_UNAVAILABLE_MESSAGE } };
  }
  let userId = "";
  try {
    userId = await sessionUserId(headers) ?? "";
  } catch (error) {
    console.error("session lookup failed", error instanceof Error ? error.name : "error");
    return { status: 503, body: { message: ACCOUNT_UNAVAILABLE_MESSAGE } };
  }
  try {
    return await handleShelfHttp(method, userId, body, store);
  } catch (error) {
    console.error("shelf request failed", error instanceof Error ? error.name : "error");
    return { status: 503, body: { message: ACCOUNT_UNAVAILABLE_MESSAGE } };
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
function jsonResponse(result) {
  return Response.json(result.body, { status: result.status });
}

// src/server/functionHttp.ts
async function readLimitedJson(request, maxBytes = MAX_BODY_BYTES) {
  try {
    const text = await readBodyText(request, maxBytes);
    if (text.length > maxBytes) {
      return { ok: false, status: 400 };
    }
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400 };
  }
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
async function readBodyText(request, maxBytes) {
  if (typeof request.text === "function") {
    const text2 = await request.text();
    return text2.length > maxBytes ? text2.slice(0, maxBytes + 1) : text2;
  }
  const decoder = new TextDecoder();
  let text = "";
  const stream = request;
  for await (const chunk of stream) {
    text += typeof chunk === "string" ? chunk : decoder.decode(chunk, { stream: true });
    if (text.length > maxBytes) {
      return text;
    }
  }
  return text;
}
function sendResult(result, response) {
  if (response && typeof response.end === "function") {
    response.statusCode = result.status;
    response.setHeader("Content-Type", "application/json");
    response.end(JSON.stringify(result.body));
    return void 0;
  }
  return jsonResponse(result);
}

// server/routes/shelf.ts
async function handler(request, response) {
  const method = request.method || "GET";
  if (method !== "GET" && method !== "PUT" && method !== "POST") {
    return sendResult({ status: 405, body: { message: "Method not allowed" } }, response);
  }
  let body;
  if (method !== "GET") {
    const parsed = await readShelfBody(request);
    if (!parsed.ok) {
      return sendResult({ status: 400, body: { message: INVALID_REQUEST_MESSAGE } }, response);
    }
    body = parsed.body;
  }
  return sendResult(
    await handleAccountRequest(method, request.headers, body, clientKeyFromRequest(request)),
    response
  );
}
async function readShelfBody(request) {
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
export {
  handler as default
};
