// src/server/digestApi.ts
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";

// src/utils/digestCache.ts
var STORIES_PER_PAGE = 10;
var MAX_NEWS_PAGE = 5;
function parseNewsPage(value) {
  return Math.min(parseBoundedInt(value, 1), MAX_NEWS_PAGE);
}
function parseNewsPageSize(value) {
  return Math.min(parseBoundedInt(value, STORIES_PER_PAGE), STORIES_PER_PAGE);
}
function parseBoundedInt(value, fallback) {
  if (value === null || value.trim() === "") {
    return fallback;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return fallback;
  }
  return parsed;
}

// src/utils/geminiModel.ts
var UPSTREAM_TIMEOUT_MS = 12e3;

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

// src/utils/mapCurrentsNews.ts
var DAY_MS = 24 * 60 * 60 * 1e3;
function toRfc3339Seconds(date) {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}
function toIsoPublishedAt(published) {
  if (!published || typeof published !== "string") {
    return null;
  }
  const trimmed = published.trim();
  if (!trimmed) {
    return null;
  }
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.\d+)?(?:\s*(Z|([+-])(\d{2}):?(\d{2})))?$/.exec(trimmed);
  if (match) {
    const date = match[1];
    const time = match[2];
    const zone = match[3];
    const sign = match[4];
    const hours = match[5];
    const minutes = match[6];
    if (!zone || zone === "Z" || sign === "+" && hours === "00" && minutes === "00") {
      return `${date}T${time}Z`;
    }
    if (sign && hours && minutes) {
      return `${date}T${time}${sign}${hours}:${minutes}`;
    }
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString();
}
function currentsSearchWindow(now, days = 7) {
  const end = new Date(now.getTime());
  const start = new Date(end.getTime() - days * DAY_MS);
  return {
    startDate: toRfc3339Seconds(start),
    endDate: toRfc3339Seconds(end)
  };
}
function sourceNameFromUrl(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./i, "");
    return host || "Unknown";
  } catch {
    return "Unknown";
  }
}
function mapCurrentsArticle(item) {
  const url = sanitizeUrl(item.url);
  const title = typeof item.title === "string" ? item.title.trim() : "";
  const publishedAt = toIsoPublishedAt(item.published);
  if (!url || !title || !publishedAt) {
    return null;
  }
  const description = typeof item.description === "string" ? item.description.trim() : "";
  return {
    url,
    title,
    description: description || null,
    source: { name: sourceNameFromUrl(url) },
    publishedAt
  };
}
function mapCurrentsNews(news) {
  if (!news) {
    return [];
  }
  const mapped = [];
  for (const item of news) {
    const article = mapCurrentsArticle(item);
    if (article) {
      mapped.push(article);
    }
  }
  return mapped;
}

// src/utils/userFacingError.ts
var NEWS_LIMIT_MESSAGE = "News rate limit exceeded. Please try again later.";
var NEWS_UNAVAILABLE_MESSAGE = "The news service is unavailable. Please try again.";
var INVALID_REQUEST_MESSAGE = "That request could not be processed.";
var NOT_CONFIGURED_MESSAGE = "The briefing service is not configured.";
var LIMIT_PATTERN = /rate limit|request limit|too many requests|quota|resource[_\s-]?exhausted|limit:\s*0|daily limit/i;
function isProviderLimitMessage(message) {
  return LIMIT_PATTERN.test(message);
}

// src/server/requestLimits.ts
var MAX_QUERY_LENGTH = 80;
var NEWS_CACHE_TTL_MS = 5 * 60 * 1e3;
var NEWS_RATE_LIMIT = 40;
var RATE_WINDOW_MS = 6e4;
var MAX_CACHE_ENTRIES = 100;
var LANGUAGES = ["en", "es", "fr", "de", "hi", "pt", "ja", "zh"];
var COUNTRIES = ["any", "us", "gb", "au", "nz", "ca", "in"];
var buckets = /* @__PURE__ */ new Map();
var newsCache = /* @__PURE__ */ new Map();
function parseNewsQuery(query) {
  if (!query) {
    return null;
  }
  const trimmed = query.trim();
  if (!trimmed || trimmed.length > MAX_QUERY_LENGTH) {
    return null;
  }
  return trimmed;
}
function parseWindowParam(value) {
  if (value === null || value === void 0 || value === "") {
    return 7;
  }
  const text = String(value);
  if (text === "1" || text === "3" || text === "7") {
    return Number(text);
  }
  return null;
}
function parseLanguageParam(value) {
  if (value === null || value === void 0 || value === "") {
    return "en";
  }
  const lower = value.toLowerCase();
  return LANGUAGES.find((language) => language === lower) ?? null;
}
function parseCountryParam(value) {
  if (value === null || value === void 0 || value === "") {
    return "any";
  }
  const lower = value.toLowerCase();
  return COUNTRIES.find((country) => country === lower) ?? null;
}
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
function newsCacheKey(parts) {
  return [parts.query, parts.page, parts.pageSize, parts.windowDays, parts.language, parts.country].join("|");
}
function readNewsCache(key, now = Date.now()) {
  const entry = newsCache.get(key);
  if (!entry) {
    return null;
  }
  if (entry.expiresAt <= now) {
    newsCache.delete(key);
    return null;
  }
  return entry.body;
}
function writeNewsCache(key, body, now = Date.now()) {
  if (newsCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = newsCache.keys().next().value;
    if (oldest) {
      newsCache.delete(oldest);
    }
  }
  newsCache.set(key, { expiresAt: now + NEWS_CACHE_TTL_MS, body });
}
function clampNewsPage(page) {
  if (!Number.isInteger(page) || page === void 0 || page < 1) {
    return 1;
  }
  return Math.min(page, MAX_NEWS_PAGE);
}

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
function readServerApiKeys(sources) {
  const pick = (name) => {
    for (const source of sources) {
      const value = source[name];
      if (value) {
        return value;
      }
    }
    return "";
  };
  return {
    currentsApiKey: pick("CURRENTS_API_KEY"),
    geminiApiKey: pick("GEMINI_API_KEY")
  };
}
async function handleNews(query, currentsApiKey, options = {}) {
  const started = Date.now();
  const finish = (result, articleCount = 0, cache = "none") => {
    logApi({ route: "news", status: result.status, latencyMs: Date.now() - started, articleCount, cache });
    return result;
  };
  if (options.clientKey && !allowRequest(`news:${options.clientKey}`, NEWS_RATE_LIMIT)) {
    return finish({ status: 429, body: { message: NEWS_LIMIT_MESSAGE } });
  }
  const safeQuery = parseNewsQuery(query);
  if (!safeQuery) {
    return finish({ status: 400, body: { message: INVALID_REQUEST_MESSAGE } });
  }
  const windowDays = parseWindowParam(options.windowDays);
  const language = parseLanguageParam(options.language);
  const country = parseCountryParam(options.country);
  if (!windowDays || !language || !country) {
    return finish({ status: 400, body: { message: INVALID_REQUEST_MESSAGE } });
  }
  if (!currentsApiKey) {
    logOnce("missing_config");
    return finish({ status: 500, body: { message: NOT_CONFIGURED_MESSAGE } });
  }
  const page = clampNewsPage(options.page);
  const pageSize = parseNewsPageSize(options.pageSize === void 0 ? null : String(options.pageSize));
  const cacheKey = newsCacheKey({ query: safeQuery, page, pageSize, windowDays, language, country });
  const cacheNow = options.now?.getTime();
  const cached = cacheNow === void 0 ? readNewsCache(cacheKey) : readNewsCache(cacheKey, cacheNow);
  if (cached && typeof cached === "object" && cached !== null && "articles" in cached) {
    const articles = cached.articles;
    const count = Array.isArray(articles) ? articles.length : 0;
    return finish({ status: 200, body: cached }, count, "hit");
  }
  const now = options.now ?? /* @__PURE__ */ new Date();
  const { startDate, endDate } = currentsSearchWindow(now, windowDays);
  const params = new URLSearchParams({
    keywords: safeQuery,
    language,
    page_number: String(page),
    page_size: String(pageSize),
    start_date: startDate,
    end_date: endDate
  });
  if (country !== "any") {
    params.set("country", country);
  }
  try {
    const apiRes = await fetch(`https://api.currentsapi.services/v1/search?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${currentsApiKey}`,
        "User-Agent": "DailyDigestApp/1.0"
      },
      signal: timeoutSignal(UPSTREAM_TIMEOUT_MS)
    });
    const rawText = await apiRes.text();
    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      return finish({ status: 502, body: { message: NEWS_UNAVAILABLE_MESSAGE } });
    }
    const providerMessage = typeof data.message === "string" ? data.message : "";
    if (apiRes.status === 429 || isProviderLimitMessage(providerMessage)) {
      return finish({ status: 429, body: { message: NEWS_LIMIT_MESSAGE } });
    }
    if (!apiRes.ok || data.status === "error") {
      return finish({ status: 502, body: { message: NEWS_UNAVAILABLE_MESSAGE } });
    }
    const body = { articles: mapCurrentsNews(data.news) };
    if (cacheNow === void 0) {
      writeNewsCache(cacheKey, body);
    } else {
      writeNewsCache(cacheKey, body, cacheNow);
    }
    return finish({ status: 200, body }, body.articles.length, "miss");
  } catch {
    return finish({ status: 502, body: { message: NEWS_UNAVAILABLE_MESSAGE } });
  }
}
function jsonResponse(result) {
  return Response.json(result.body, { status: result.status });
}
function timeoutSignal(ms) {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return AbortSignal.timeout(ms);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}
function vitestIsRunning() {
  const runtime = globalThis;
  return Boolean(runtime.process?.env?.VITEST);
}
function logApi(event) {
  if (vitestIsRunning()) {
    return;
  }
  console.info(JSON.stringify({
    event: "api",
    route: event.route,
    status: event.status,
    latencyMs: event.latencyMs,
    articleCount: event.articleCount ?? 0,
    topicCount: event.topicCount ?? 0,
    cache: event.cache ?? "none"
  }));
}
var loggedMissing = false;
function logOnce(event) {
  if (loggedMissing || vitestIsRunning()) {
    return;
  }
  loggedMissing = true;
  console.error(JSON.stringify({ event }));
}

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
function sendResult(result, response) {
  if (response && typeof response.end === "function") {
    response.statusCode = result.status;
    response.setHeader("Content-Type", "application/json");
    response.end(JSON.stringify(result.body));
    return void 0;
  }
  return jsonResponse(result);
}

// server/routes/news.ts
async function handler(request, response) {
  if (request.method !== "GET") {
    return sendResult({ status: 405, body: { message: "Method not allowed" } }, response);
  }
  const url = requestUrl(request);
  const { currentsApiKey } = readServerApiKeys([process.env]);
  const pageValue = url.searchParams.get("page");
  const pageSizeValue = url.searchParams.get("pageSize");
  const windowValue = url.searchParams.get("window");
  return sendResult(await handleNews(url.searchParams.get("query"), currentsApiKey, {
    page: parseNewsPage(pageValue),
    pageSize: parseNewsPageSize(pageSizeValue),
    windowDays: windowValue === null ? void 0 : Number(windowValue),
    language: url.searchParams.get("language"),
    country: url.searchParams.get("country"),
    clientKey: clientKeyFromRequest(request)
  }), response);
}
export {
  handler as default
};
