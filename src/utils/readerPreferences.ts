import type { AudioScope, BriefingCountry, BriefingLanguage, SearchWindowDays } from '../domain/index';
import { defaultActiveBuiltinIds, sanitizeBuiltinIds } from './builtinTopics';

/** localStorage key for window, language, sources, and audio choices. */
export const PREFERENCES_KEY = 'reader_preferences';

/** localStorage key for the URLs in the previous page-1 briefing. */
export const PREVIOUS_URLS_KEY = 'previous_briefing_urls';

/** Playback speeds the audio control offers. */
export const AUDIO_RATES = [1, 1.25, 1.5] as const;

/** How many hidden publishers to remember. */
export const MAX_SOURCE_PREFS = 40;

/** Longest custom topic the reader can add. */
export const MAX_TOPIC_LABEL = 80;

/** How many custom topics can be stored. */
export const MAX_CUSTOM_TOPICS = 20;

/** How many bookmarks can be stored. */
export const MAX_BOOKMARKS = 100;

/** Light, dark, or the operating system setting. */
export type ThemeChoice = 'light' | 'dark' | 'system';

/**
 * Choices that stay on this browser.
 */
export interface ReaderPreferences {
  /** How many days of headlines to request. */
  windowDays: SearchWindowDays;
  /** News language. */
  language: BriefingLanguage;
  /** Country filter. */
  country: BriefingCountry;
  /** Publishers hidden from the briefing. */
  mutedSources: string[];
  /** Web Speech playback rate. */
  audioRate: number;
  /** Web Speech voice URI. Empty uses the browser default. */
  audioVoiceURI: string;
  /** Whether audio reads five stories or the whole page. */
  audioScope: AudioScope;
  /** Page appearance. */
  theme: ThemeChoice;
  /** Built-in topics that are selected. Absent storage uses Technology and AI. */
  activeBuiltinIds: string[];
}

/**
 * Default reader choices.
 *
 * @returns Preferences for a first visit.
 */
export function defaultPreferences(): ReaderPreferences {
  return {
    windowDays: 7,
    language: 'en',
    country: 'any',
    mutedSources: [],
    audioRate: 1,
    audioVoiceURI: '',
    audioScope: 'top5',
    theme: 'light',
    activeBuiltinIds: defaultActiveBuiltinIds(),
  };
}

/**
 * Reads saved preferences. Invalid fields fall back to the defaults.
 *
 * @param storage - Browser local storage, when it exists.
 * @returns Preferences safe to put in the store.
 */
export function readPreferences(storage: Pick<Storage, 'getItem'> | undefined): ReaderPreferences {
  const defaults = defaultPreferences();
  if (!storage) {
    return defaults;
  }
  try {
    const raw = storage.getItem(PREFERENCES_KEY);
    if (!raw) {
      return defaults;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return defaults;
    }
    const record = parsed as Partial<ReaderPreferences>;
    return {
      windowDays: record.windowDays === 1 || record.windowDays === 3 || record.windowDays === 7 ? record.windowDays : defaults.windowDays,
      language: isLanguage(record.language) ? record.language : defaults.language,
      country: isCountry(record.country) ? record.country : defaults.country,
      mutedSources: stringList(record.mutedSources),
      audioRate: AUDIO_RATES.find((rate) => rate === record.audioRate) ?? defaults.audioRate,
      audioVoiceURI: typeof record.audioVoiceURI === 'string' ? record.audioVoiceURI.slice(0, 200) : '',
      audioScope: record.audioScope === 'full' ? 'full' : 'top5',
      theme: isTheme(record.theme) ? record.theme : defaults.theme,
      activeBuiltinIds: 'activeBuiltinIds' in record
        ? sanitizeBuiltinIds(record.activeBuiltinIds)
        : defaults.activeBuiltinIds,
    };
  } catch {
    return defaults;
  }
}

/**
 * Persists reader preferences.
 *
 * @param storage - Browser local storage, when it exists.
 * @param preferences - Choices to keep.
 */
export function writePreferences(
  storage: Pick<Storage, 'setItem'> | undefined,
  preferences: ReaderPreferences,
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
  } catch {
    // Quota failures leave the in-memory choice in place.
  }
}

/**
 * URLs in this briefing that were not in the previous one.
 * An empty previous list marks nothing, so the first briefing is not all "new".
 *
 * @param urls - Article URLs in the briefing just compiled.
 * @param previous - URLs stored from the last page-1 briefing.
 * @returns URLs that are new since the previous compile.
 */
export function freshBriefingUrls(urls: readonly string[], previous: readonly string[]): string[] {
  if (previous.length === 0) {
    return [];
  }
  const known = new Set(previous);
  return urls.filter((url) => !known.has(url));
}

/**
 * Marks URLs that were not in the previous page-1 briefing, then stores this list.
 * The first briefing marks nothing, so every story is not labelled new.
 *
 * @param urls - Article URLs in the briefing just compiled.
 * @param storage - Browser local storage, when it exists.
 * @returns URLs that are new since the previous compile.
 */
export function rememberBriefingUrls(
  urls: string[],
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined,
): string[] {
  const previous = new Set(readPreviousUrls(storage));
  const fresh = previous.size === 0 ? [] : urls.filter((url) => !previous.has(url));
  if (storage) {
    try {
      storage.setItem(PREVIOUS_URLS_KEY, JSON.stringify(urls.slice(0, 50)));
    } catch {
      // The badges can wait until the next successful write.
    }
  }
  return fresh;
}

/**
 * Adds or removes a publisher from a preference list.
 *
 * @param list - Current names.
 * @param source - Publisher to toggle.
 * @returns The updated list.
 */
export function toggleNamedSource(list: string[], source: string): string[] {
  const trimmed = source.trim().slice(0, 80);
  if (!trimmed) {
    return list;
  }
  const exists = list.some((item) => item.toLowerCase() === trimmed.toLowerCase());
  if (exists) {
    return list.filter((item) => item.toLowerCase() !== trimmed.toLowerCase());
  }
  return [...list, trimmed].slice(-MAX_SOURCE_PREFS);
}

/**
 * Trims a custom topic and rejects blanks and oversized labels.
 *
 * @param label - Text from the topic field.
 * @returns The label to store, or null when it should be ignored.
 */
export function cleanTopicLabel(label: string): string | null {
  const trimmed = [...label.trim()].filter((char) => char.charCodeAt(0) >= 32).join('');
  if (!trimmed || trimmed.length > MAX_TOPIC_LABEL) {
    return null;
  }
  return trimmed;
}

function readPreviousUrls(storage: Pick<Storage, 'getItem'> | undefined): string[] {
  if (!storage) {
    return [];
  }
  try {
    const raw = storage.getItem(PREVIOUS_URLS_KEY);
    if (!raw) {
      return [];
    }
    return stringList(JSON.parse(raw) as unknown);
  } catch {
    return [];
  }
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim().slice(0, 80))
    .slice(0, MAX_SOURCE_PREFS);
}

function isLanguage(value: unknown): value is BriefingLanguage {
  return value === 'en' || value === 'es' || value === 'fr' || value === 'de'
    || value === 'hi' || value === 'pt' || value === 'ja' || value === 'zh';
}

function isCountry(value: unknown): value is BriefingCountry {
  return value === 'any' || value === 'us' || value === 'gb' || value === 'au'
    || value === 'nz' || value === 'ca' || value === 'in';
}

function isTheme(value: unknown): value is ThemeChoice {
  return value === 'light' || value === 'dark' || value === 'system';
}

/**
 * Light or dark after resolving the system setting.
 *
 * @param theme - The stored choice.
 * @param prefersDark - Whether the operating system is in dark mode.
 * @returns The theme the page should paint.
 */
export function resolveTheme(theme: ThemeChoice, prefersDark: boolean): 'light' | 'dark' {
  if (theme === 'dark') {
    return 'dark';
  }
  if (theme === 'system') {
    return prefersDark ? 'dark' : 'light';
  }
  return 'light';
}
