import type { Article, Topic } from '../domain/index';
import type { DigestLayout } from './digestCache';
import { readLayout, writeLayout } from './digestCache';
import {
  MAX_BOOKMARKS,
  MAX_CUSTOM_TOPICS,
  PREVIOUS_URLS_KEY,
  cleanTopicLabel,
  readPreferences,
  writePreferences,
  type ReaderPreferences,
} from './readerPreferences';
import { sanitizeUrl } from './sanitizeUrl';

/** localStorage key for custom topics. */
export const CUSTOM_TOPICS_STORAGE_KEY = 'custom_topics';

/** localStorage key for saved articles. */
export const BOOKMARKS_STORAGE_KEY = 'saved_articles';

/** How many previous briefing URLs are kept for the New badge. */
export const MAX_PREVIOUS_URLS = 50;

/**
 * A browser storage object with the methods the shelf uses.
 */
export interface ShelfStorage {
  /** Reads one key. */
  getItem: (key: string) => string | null;
  /** Writes one key. */
  setItem: (key: string, value: string) => void;
}

/**
 * Preferences that are the same on every device.
 * The speech voice stays on the browser that has that voice installed.
 */
export interface SyncedPreferences {
  /** How many days of headlines to request. */
  windowDays: ReaderPreferences['windowDays'];
  /** News language. */
  language: ReaderPreferences['language'];
  /** Country filter. */
  country: ReaderPreferences['country'];
  /** Publishers hidden from the briefing. */
  mutedSources: string[];
  /** Web Speech playback rate. */
  audioRate: number;
  /** Whether audio reads five stories or the whole page. */
  audioScope: ReaderPreferences['audioScope'];
  /** Page appearance. */
  theme: ReaderPreferences['theme'];
  /** Built-in topics that are selected. */
  activeBuiltinIds: string[];
}

/**
 * Saved stories, topics, and reader choices for one account.
 */
export interface AccountShelf {
  /** Choices that follow the account. */
  preferences: SyncedPreferences;
  /** Topics this reader added. */
  customTopics: Topic[];
  /** Stories this reader saved. */
  bookmarks: Article[];
  /** Classic or newsprint. */
  layout: DigestLayout;
  /** Page-1 URLs from the previous compile, used for the New badge. */
  previousUrls: string[];
  /** Whether this browser's local shelf has already been copied once. */
  importedLocal: boolean;
}

/**
 * Empty account shelf.
 *
 * @returns Defaults for a reader with nothing saved.
 */
export function emptyShelf(): AccountShelf {
  return {
    preferences: syncedPreferences(readPreferences(undefined)),
    customTopics: [],
    bookmarks: [],
    layout: 'classic',
    previousUrls: [],
    importedLocal: false,
  };
}

/**
 * Drops the device-specific voice from a preference record.
 *
 * @param preferences - Full reader preferences.
 * @returns The fields that can be stored on the account.
 */
export function syncedPreferences(preferences: ReaderPreferences): SyncedPreferences {
  return {
    windowDays: preferences.windowDays,
    language: preferences.language,
    country: preferences.country,
    mutedSources: preferences.mutedSources,
    audioRate: preferences.audioRate,
    audioScope: preferences.audioScope,
    theme: preferences.theme,
    activeBuiltinIds: preferences.activeBuiltinIds,
  };
}

/**
 * Reads the shelf currently stored in this browser.
 *
 * @param storage - Browser local storage, when it exists.
 * @returns A shelf safe to import. The voice is not included.
 */
export function readLocalShelf(storage: Pick<ShelfStorage, 'getItem'> | undefined): AccountShelf {
  const preferences = readPreferences(storage);
  return {
    preferences: syncedPreferences(preferences),
    customTopics: parseCustomTopics(readJson(storage, CUSTOM_TOPICS_STORAGE_KEY)),
    bookmarks: parseBookmarks(readJson(storage, BOOKMARKS_STORAGE_KEY)),
    layout: readLayout(storage),
    previousUrls: parsePreviousUrls(readJson(storage, PREVIOUS_URLS_KEY)),
    importedLocal: false,
  };
}

/**
 * Writes a shelf back to this browser, including the voice that stays local.
 *
 * @param storage - Browser local storage, when it exists.
 * @param shelf - Account shelf to keep on this device.
 * @param audioVoiceURI - Voice URI for this computer.
 */
export function writeLocalShelf(
  storage: ShelfStorage | undefined,
  shelf: AccountShelf,
  audioVoiceURI: string,
): void {
  if (!storage) {
    return;
  }
  const preferences = readPreferences(storage);
  writePreferences(storage, {
    ...preferences,
    ...shelf.preferences,
    audioVoiceURI,
  });
  writeLayout(storage, shelf.layout);
  try {
    storage.setItem(CUSTOM_TOPICS_STORAGE_KEY, JSON.stringify(shelf.customTopics));
    storage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(shelf.bookmarks));
    storage.setItem(PREVIOUS_URLS_KEY, JSON.stringify(shelf.previousUrls));
  } catch {
    // Quota failures leave the in-memory shelf in place.
  }
}

/**
 * Accepts an account shelf from the network or from storage JSON.
 * Invalid entries are dropped. A non-object is rejected.
 *
 * @param value - Parsed JSON.
 * @returns A shelf within the product caps, or null when the body is not an object.
 */
export function parseAccountShelf(value: unknown): AccountShelf | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const preferences = readPreferences({
    getItem: () => JSON.stringify(record.preferences ?? {}),
  });
  return {
    preferences: syncedPreferences(preferences),
    customTopics: parseCustomTopics(record.customTopics),
    bookmarks: parseBookmarks(record.bookmarks),
    layout: record.layout === 'newsprint' ? 'newsprint' : record.layout === 'classic' ? 'classic' : 'classic',
    previousUrls: parsePreviousUrls(record.previousUrls),
    importedLocal: record.importedLocal === true,
  };
}

/**
 * Copies this browser's shelf into an account once.
 * A later call returns the account shelf unchanged.
 *
 * @param existing - Shelf already stored for the account, if any.
 * @param incoming - Shelf from the browser that is signing in.
 * @returns The shelf to keep, marked as imported.
 */
export function mergeImportedShelf(existing: AccountShelf | null, incoming: AccountShelf): AccountShelf {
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
    importedLocal: true,
  };
}

/**
 * Builds the shelf payload from the in-memory reader state.
 *
 * @param state - Fields the account stores.
 * @returns A shelf without the device voice.
 */
export function shelfFromState(state: {
  topics: Topic[];
  bookmarks: Article[];
  layout: DigestLayout;
  previousUrls: string[];
  windowDays: ReaderPreferences['windowDays'];
  language: ReaderPreferences['language'];
  country: ReaderPreferences['country'];
  mutedSources: string[];
  audioRate: number;
  audioScope: ReaderPreferences['audioScope'];
  theme: ReaderPreferences['theme'];
}): AccountShelf {
  return {
    preferences: {
      windowDays: state.windowDays,
      language: state.language,
      country: state.country,
      mutedSources: state.mutedSources,
      audioRate: state.audioRate,
      audioScope: state.audioScope,
      theme: state.theme,
      activeBuiltinIds: state.topics
        .filter((topic) => !topic.isCustom && topic.isActive)
        .map((topic) => topic.id),
    },
    customTopics: state.topics.filter((topic) => topic.isCustom),
    bookmarks: state.bookmarks,
    layout: state.layout,
    previousUrls: state.previousUrls,
    importedLocal: false,
  };
}

function readJson(storage: Pick<ShelfStorage, 'getItem'> | undefined, key: string): unknown {
  if (!storage) {
    return undefined;
  }
  try {
    const raw = storage.getItem(key);
    if (!raw) {
      return undefined;
    }
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Keeps custom topics that have a usable label.
 *
 * @param value - Parsed JSON.
 * @returns At most 20 custom topics.
 */
export function parseCustomTopics(value: unknown): Topic[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const topics: Topic[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const record = item as Record<string, unknown>;
    const label = typeof record.label === 'string' ? cleanTopicLabel(record.label) : null;
    const id = shortText(record.id, 80);
    const query = shortText(record.query, 80);
    if (!label || !id || !query || typeof record.isActive !== 'boolean') {
      continue;
    }
    topics.push({ id, label, query, isActive: record.isActive, isCustom: true });
  }
  return topics.slice(-MAX_CUSTOM_TOPICS);
}

/**
 * Keeps saved articles whose links are ordinary web URLs.
 *
 * @param value - Parsed JSON.
 * @returns At most 100 articles.
 */
export function parseBookmarks(value: unknown): Article[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const articles: Article[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const record = item as Record<string, unknown>;
    const id = shortText(record.id, 80);
    const title = shortText(record.title, 300);
    const url = typeof record.url === 'string' ? sanitizeUrl(record.url) : null;
    const sourceName = shortText(record.sourceName, 120);
    const publishedAt = shortText(record.publishedAt, 40);
    const topicId = shortText(record.topicId, 80);
    if (!id || !title || !url || !sourceName || !publishedAt || !topicId) {
      continue;
    }
    const description = record.description === null ? null : shortText(record.description, 2000);
    if (record.description !== null && description === null) {
      continue;
    }
    articles.push({ id, title, description, url, sourceName, publishedAt, topicId });
  }
  return articles.slice(-MAX_BOOKMARKS);
}

function parsePreviousUrls(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const urls: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') {
      continue;
    }
    const url = sanitizeUrl(item);
    if (url) {
      urls.push(url);
    }
  }
  return urls.slice(0, MAX_PREVIOUS_URLS);
}

function shortText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) {
    return null;
  }
  return trimmed;
}
