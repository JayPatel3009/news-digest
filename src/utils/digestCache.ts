import type { Digest } from '../domain/index';

/** Stories shown on one briefing page. */
export const STORIES_PER_PAGE = 10;

/** Deepest page the news route will request. Later pages would only burn quota. */
export const MAX_NEWS_PAGE = 5;

/** sessionStorage key for the last briefing. Kept so an older tab still restores. */
export const DIGEST_SESSION_KEY = 'last_digest';

/** localStorage key for the Classic / Newsprint choice. */
export const LAYOUT_STORAGE_KEY = 'digest_layout';

/** Visual layout for the story list. */
export type DigestLayout = 'classic' | 'newsprint';

/**
 * A page that was requested and came back with nothing to show.
 */
export interface EmptyDigestPage {
  /** Marks this cache entry as an exhausted page. */
  empty: true;
}

/** One finished page: either a digest or a recorded empty result. */
export type CachedDigestPage = Digest | EmptyDigestPage;

/**
 * Every page loaded for one set of topics during this browser tab.
 */
export interface DigestPageCache {
  /** Sorted active topic ids. A different set does not reuse these pages. */
  topicKey: string;
  /** Page currently on screen. */
  currentPage: number;
  /** Finished pages, keyed by page number. */
  pages: Record<string, CachedDigestPage>;
  /** Last page that returned fewer than 10 stories, when that is already known. */
  lastPage: number | null;
}

/** Result of trying to load one page, used to decide what is safe to store. */
export type PageLoadOutcome =
  | { type: 'digest'; digest: Digest; fetchedCount: number }
  | { type: 'empty' }
  | { type: 'limit' }
  | { type: 'error' };

/**
 * Stable key for the topics that produced a page.
 *
 * @param topicIds - Active topic ids, in any order.
 * @returns Sorted ids joined for cache lookup.
 */
export function topicSignature(topicIds: string[]): string {
  return [...topicIds].sort().join('|');
}

/**
 * How many stories to ask from each topic so the merged page is about 10.
 *
 * @param topicCount - Number of active topics.
 * @returns Currents `page_size` for one topic. One topic still requests 10.
 */
export function pageSizeForTopicCount(topicCount: number): number {
  if (topicCount <= 1) {
    return STORIES_PER_PAGE;
  }
  return Math.max(1, Math.ceil(STORIES_PER_PAGE / topicCount));
}

/**
 * Reads a 1-based page index. Missing and invalid values fall back to 1.
 * Pages above {@link MAX_NEWS_PAGE} clamp to that cap.
 *
 * @param value - Raw `page` query parameter.
 * @returns A page number from 1 to {@link MAX_NEWS_PAGE}.
 */
export function parseNewsPage(value: string | null): number {
  return Math.min(parseBoundedInt(value, 1), MAX_NEWS_PAGE);
}

/**
 * Reads a page size. Missing and invalid values fall back to 10, and the result never exceeds 10.
 *
 * @param value - Raw `pageSize` query parameter.
 * @returns A page size from 1 to 10.
 */
export function parseNewsPageSize(value: string | null): number {
  return Math.min(parseBoundedInt(value, STORIES_PER_PAGE), STORIES_PER_PAGE);
}

/**
 * An empty cache for a topic set that has not loaded a page yet.
 *
 * @param topicKey - Sorted active topic ids.
 * @returns A cache positioned on page 1 with no stored pages.
 */
export function emptyPageCache(topicKey = ''): DigestPageCache {
  return {
    topicKey,
    currentPage: 1,
    pages: {},
    lastPage: null,
  };
}

/**
 * Keeps the cache when the topics match, and starts a fresh one when they do not.
 *
 * @param existing - Cache currently in memory.
 * @param topicKey - Signature of the topics about to be loaded.
 * @returns The cache to read and write, and whether the topic set changed.
 */
export function cacheForTopics(
  existing: DigestPageCache,
  topicKey: string,
): { cache: DigestPageCache; changed: boolean } {
  if (existing.topicKey === topicKey) {
    return { cache: existing, changed: false };
  }
  return { cache: emptyPageCache(topicKey), changed: true };
}

/**
 * Whether this page still needs a Currents and Gemini request.
 * A forced refresh always fetches. A stored page, including an empty one, does not.
 *
 * @param cache - Pages already stored for these topics.
 * @param page - Page the user asked to open.
 * @param force - True when Refresh Briefing should replace the stored page.
 * @returns True when the adapters should run.
 */
export function shouldFetchPage(cache: DigestPageCache, page: number, force: boolean): boolean {
  if (force) {
    return true;
  }
  return cache.pages[String(page)] === undefined;
}

/**
 * Stores a finished page, or leaves the cache untouched when the load failed.
 * A rate-limit or unexpected error is never recorded as an empty page.
 *
 * @param cache - Cache before this attempt.
 * @param page - Page that was requested.
 * @param outcome - What the load produced.
 * @returns The cache to persist. Failures return the same pages and current page.
 */
export function cacheAfterLoad(
  cache: DigestPageCache,
  page: number,
  outcome: PageLoadOutcome,
): DigestPageCache {
  if (outcome.type === 'limit' || outcome.type === 'error') {
    return cache;
  }

  if (outcome.type === 'empty') {
    return {
      ...cache,
      currentPage: page,
      lastPage: page,
      pages: { ...cache.pages, [String(page)]: { empty: true } },
    };
  }

  const ended = outcome.fetchedCount < STORIES_PER_PAGE;
  return {
    ...cache,
    currentPage: page,
    lastPage: ended ? page : cache.lastPage === page ? null : cache.lastPage,
    pages: { ...cache.pages, [String(page)]: outcome.digest },
  };
}

/**
 * Parses sessionStorage, including a briefing saved before paging existed.
 * That older object becomes page 1.
 *
 * @param raw - JSON from `last_digest`, or null when nothing is stored.
 * @returns A page cache, or null when the payload is missing or unusable.
 */
export function parseDigestCache(raw: string | null): DigestPageCache | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (isPageCache(parsed)) {
      return {
        topicKey: parsed.topicKey,
        currentPage: parsed.currentPage > 0 ? parsed.currentPage : 1,
        pages: sanitizePages(parsed.pages),
        lastPage: typeof parsed.lastPage === 'number' && parsed.lastPage > 0 ? parsed.lastPage : null,
      };
    }

    if (isDigest(parsed)) {
      const topicIds = Array.isArray(parsed.topicIds) ? parsed.topicIds : [];
      return {
        topicKey: topicSignature(topicIds),
        currentPage: 1,
        lastPage: parsed.items.length < STORIES_PER_PAGE ? 1 : null,
        pages: { '1': { ...parsed, isFromCache: true } },
      };
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Reads the briefing cache from sessionStorage.
 *
 * @param storage - Browser session storage, when it exists.
 * @returns The stored pages, or null when there is nothing usable.
 */
export function readDigestCache(storage: Pick<Storage, 'getItem'> | undefined): DigestPageCache | null {
  if (!storage) {
    return null;
  }
  try {
    return parseDigestCache(storage.getItem(DIGEST_SESSION_KEY));
  } catch {
    return null;
  }
}

/**
 * Writes the briefing cache back to the same sessionStorage key.
 *
 * @param storage - Browser session storage, when it exists.
 * @param cache - Pages to keep for this tab.
 */
export function writeDigestCache(
  storage: Pick<Storage, 'setItem'> | undefined,
  cache: DigestPageCache,
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(DIGEST_SESSION_KEY, JSON.stringify(cache));
  } catch {
    // Private mode or a full quota should not break the briefing on screen.
  }
}

/**
 * Removes the briefing cache so a later refresh does not restore it.
 *
 * @param storage - Browser session storage, when it exists.
 */
export function clearDigestCache(storage: Pick<Storage, 'removeItem'> | undefined): void {
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(DIGEST_SESSION_KEY);
  } catch {
    // Ignore storage failures. The in-memory briefing is still cleared.
  }
}

/**
 * Whether a stored page has no stories.
 *
 * @param page - One cache entry.
 * @returns True when the page was saved as empty.
 */
export function isEmptyDigestPage(page: CachedDigestPage): page is EmptyDigestPage {
  return 'empty' in page && page.empty === true;
}

/**
 * Reads the saved layout. Anything other than newsprint stays on the current list.
 *
 * @param storage - Browser local storage, when it exists.
 * @returns The layout to render.
 */
export function readLayout(storage: Pick<Storage, 'getItem'> | undefined): DigestLayout {
  if (!storage) {
    return 'classic';
  }
  try {
    return storage.getItem(LAYOUT_STORAGE_KEY) === 'newsprint' ? 'newsprint' : 'classic';
  } catch {
    return 'classic';
  }
}

/**
 * Persists the layout choice.
 *
 * @param storage - Browser local storage, when it exists.
 * @param layout - Classic or newsprint.
 */
export function writeLayout(storage: Pick<Storage, 'setItem'> | undefined, layout: DigestLayout): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(LAYOUT_STORAGE_KEY, layout);
  } catch {
    // Ignore quota failures. The choice still applies for this visit.
  }
}

function parseBoundedInt(value: string | null, fallback: number): number {
  if (value === null || value.trim() === '') {
    return fallback;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return fallback;
  }
  return parsed;
}

function isDigest(value: unknown): value is Digest {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const record = value as { id?: unknown; items?: unknown };
  return typeof record.id === 'string' && Array.isArray(record.items);
}

function isPageCache(value: unknown): value is DigestPageCache {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const record = value as { topicKey?: unknown; currentPage?: unknown; pages?: unknown };
  return typeof record.topicKey === 'string'
    && typeof record.currentPage === 'number'
    && record.pages !== null
    && typeof record.pages === 'object';
}

function sanitizePages(pages: DigestPageCache['pages']): Record<string, CachedDigestPage> {
  const result: Record<string, CachedDigestPage> = {};
  for (const [key, value] of Object.entries(pages)) {
    if (!/^\d+$/.test(key)) {
      continue;
    }
    if (value && typeof value === 'object' && 'empty' in value && value.empty === true) {
      result[key] = { empty: true };
      continue;
    }
    if (isDigest(value)) {
      result[key] = value;
    }
  }
  return result;
}
