import type { BriefingCountry, BriefingLanguage, SearchWindowDays } from '../domain/index';
import { MAX_NEWS_PAGE } from '../utils/digestCache';

/** Longest keyword string accepted by `/api/news`. */
export const MAX_QUERY_LENGTH = 80;

/** Articles accepted by one summarise call. */
export const MAX_SUMMARY_ARTICLES = 20;

/** Topic labels accepted by one summarise call. */
export const MAX_TOPIC_LABELS = 10;

/** JSON body size accepted by summarise and deep-dive. */
export const MAX_BODY_BYTES = 48_000;

/** How long a Currents response can be reused. */
export const NEWS_CACHE_TTL_MS = 5 * 60 * 1000;

/** News requests allowed per client per minute. */
export const NEWS_RATE_LIMIT = 40;

/** Summary requests allowed per client per minute. */
export const SUMMARISE_RATE_LIMIT = 8;

/** Deep-dive requests allowed per client per minute. */
export const DEEP_DIVE_RATE_LIMIT = 20;

/** Account creations allowed per client per minute. */
export const AUTH_SIGNUP_RATE_LIMIT = 5;

/** Sign-in attempts allowed per client per minute. */
export const AUTH_SIGNIN_RATE_LIMIT = 10;

/** Password changes and account deletions allowed per client per minute. */
export const AUTH_PASSWORD_RATE_LIMIT = 5;

/** Shelf reads and writes allowed per client per minute. */
export const SHELF_RATE_LIMIT = 60;

/** Largest JSON body accepted by the account shelf. */
export const SHELF_MAX_BYTES = 120_000;

const RATE_WINDOW_MS = 60_000;
const MAX_CACHE_ENTRIES = 100;

const LANGUAGES: readonly BriefingLanguage[] = ['en', 'es', 'fr', 'de', 'hi', 'pt', 'ja', 'zh'];
const COUNTRIES: readonly BriefingCountry[] = ['any', 'us', 'gb', 'au', 'nz', 'ca', 'in'];

interface Bucket {
  count: number;
  resetAt: number;
}

interface CacheEntry {
  expiresAt: number;
  body: unknown;
}

const buckets = new Map<string, Bucket>();
const newsCache = new Map<string, CacheEntry>();

/**
 * Trims a news query and rejects empty or oversized values.
 *
 * @param query - Raw `query` parameter.
 * @returns The keyword string, or null when it cannot be sent to Currents.
 */
export function parseNewsQuery(query: string | null): string | null {
  if (!query) {
    return null;
  }
  const trimmed = query.trim();
  if (!trimmed || trimmed.length > MAX_QUERY_LENGTH) {
    return null;
  }
  return trimmed;
}

/**
 * Reads the search window. A missing value is 7 days. Anything else is invalid.
 *
 * @param value - Raw `window` parameter, or a number already parsed by the caller.
 * @returns The window, or null when the value is not 1, 3, or 7.
 */
export function parseWindowParam(value: string | number | null | undefined): SearchWindowDays | null {
  if (value === null || value === undefined || value === '') {
    return 7;
  }
  const text = String(value);
  if (text === '1' || text === '3' || text === '7') {
    return Number(text) as SearchWindowDays;
  }
  return null;
}

/**
 * Reads the news language. A missing value is English.
 *
 * @param value - Raw `language` parameter.
 * @returns A supported language, or null when the value is not allowed.
 */
export function parseLanguageParam(value: string | null | undefined): BriefingLanguage | null {
  if (value === null || value === undefined || value === '') {
    return 'en';
  }
  const lower = value.toLowerCase();
  return LANGUAGES.find((language) => language === lower) ?? null;
}

/**
 * Reads the country filter. A missing value means no country filter.
 *
 * @param value - Raw `country` parameter.
 * @returns A supported country, or null when the value is not allowed.
 */
export function parseCountryParam(value: string | null | undefined): BriefingCountry | null {
  if (value === null || value === undefined || value === '') {
    return 'any';
  }
  const lower = value.toLowerCase();
  return COUNTRIES.find((country) => country === lower) ?? null;
}

/**
 * Whether a parsed JSON body is small enough to score or explain.
 *
 * @param body - Already parsed JSON.
 * @returns False when the body cannot be measured or is over the byte cap.
 */
export function bodyWithinLimit(body: unknown): boolean {
  try {
    return JSON.stringify(body).length <= MAX_BODY_BYTES;
  } catch {
    return false;
  }
}

/**
 * Counts one hit against a per-client bucket.
 *
 * @param bucket - Route plus client key.
 * @param limit - Maximum hits in the current minute.
 * @param now - Clock time, so tests can move the window.
 * @returns True when the request may proceed.
 */
export function allowRequest(bucket: string, limit: number, now = Date.now()): boolean {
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

/**
 * Builds the cache key for one Currents search.
 *
 * @param parts - The fields that change the result.
 * @returns A stable key. The query is stored only inside this process.
 */
export function newsCacheKey(parts: {
  query: string;
  page: number;
  pageSize: number;
  windowDays: SearchWindowDays;
  language: BriefingLanguage;
  country: BriefingCountry;
}): string {
  return [parts.query, parts.page, parts.pageSize, parts.windowDays, parts.language, parts.country].join('|');
}

/**
 * Returns a cached news payload when it is still fresh.
 *
 * @param key - Key from `newsCacheKey`.
 * @param now - Clock time.
 * @returns The cached JSON body, or null.
 */
export function readNewsCache(key: string, now = Date.now()): unknown | null {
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

/**
 * Stores a successful news payload for a few minutes.
 *
 * @param key - Key from `newsCacheKey`.
 * @param body - JSON body returned to the client.
 * @param now - Clock time.
 */
export function writeNewsCache(key: string, body: unknown, now = Date.now()): void {
  if (newsCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = newsCache.keys().next().value;
    if (oldest) {
      newsCache.delete(oldest);
    }
  }
  newsCache.set(key, { expiresAt: now + NEWS_CACHE_TTL_MS, body });
}

/**
 * Clears in-process rate limits and the news cache. Used by tests.
 */
export function resetRequestGuards(): void {
  buckets.clear();
  newsCache.clear();
}

/**
 * Pages above the product cap collapse to the last allowed page.
 *
 * @param page - Requested page.
 * @returns A page from 1 to `MAX_NEWS_PAGE`.
 */
export function clampNewsPage(page: number | undefined): number {
  if (!Number.isInteger(page) || page === undefined || page < 1) {
    return 1;
  }
  return Math.min(page, MAX_NEWS_PAGE);
}
