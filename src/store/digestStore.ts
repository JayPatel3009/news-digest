import { create } from 'zustand';
import type { Article, AudioScope, BriefingCountry, BriefingLanguage, Digest, SearchWindowDays, Topic } from '../domain/index';
import {
  clearDigestCache,
  emptyPageCache,
  isEmptyDigestPage,
  readDigestCache,
  readLayout,
  writeDigestCache,
  writeLayout,
  type DigestLayout,
  type DigestPageCache,
} from '../utils/digestCache';
import { EMPTY_PAGE_MESSAGE } from '../utils/userFacingError';
import { applyDocumentTheme } from '../utils/applyTheme';
import { topicsFromShelf } from '../utils/builtinTopics';
import {
  MAX_BOOKMARKS,
  MAX_CUSTOM_TOPICS,
  PREVIOUS_URLS_KEY,
  cleanTopicLabel,
  freshBriefingUrls,
  readPreferences,
  toggleNamedSource,
  writePreferences,
  type ReaderPreferences,
  type ThemeChoice,
} from '../utils/readerPreferences';
import {
  parseBookmarks,
  parseCustomTopics,
  readLocalShelf,
  type AccountShelf,
  BOOKMARKS_STORAGE_KEY,
  CUSTOM_TOPICS_STORAGE_KEY,
} from '../utils/accountShelf';

export type { DigestLayout };

/** Where the shelf is written. Remote skips localStorage except for the device voice. */
let shelfMode: 'local' | 'remote' = 'local';

/**
 * Whether account saves should stay in this browser.
 *
 * @returns True for a guest. A signed-in reader is stored by the account API.
 */
function persistLocally(): boolean {
  return shelfMode !== 'remote';
}

/**
 * Loads custom topics from localStorage if available.
 *
 * @returns An array of custom Topic objects.
 */
function loadCustomTopics(): Topic[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = localStorage.getItem(CUSTOM_TOPICS_STORAGE_KEY);
    return parseCustomTopics(raw ? JSON.parse(raw) as unknown : undefined);
  } catch {
    return [];
  }
}

/**
 * Persists custom topics to localStorage while the reader is signed out.
 *
 * @param topics - All topics in the store.
 */
function saveCustomTopics(topics: Topic[]): void {
  if (!persistLocally() || typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    const customOnly = topics.filter((topic) => topic.isCustom);
    localStorage.setItem(CUSTOM_TOPICS_STORAGE_KEY, JSON.stringify(customOnly));
  } catch {
    // Storage quota or restriction error, fail gracefully
  }
}

/**
 * Loads saved articles from localStorage.
 *
 * @returns Array of saved Article objects.
 */
function loadBookmarks(): Article[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    return parseBookmarks(raw ? JSON.parse(raw) as unknown : undefined);
  } catch {
    return [];
  }
}

/**
 * Persists saved articles to localStorage while the reader is signed out.
 *
 * @param bookmarks - The updated array of bookmarked articles.
 */
function saveBookmarks(bookmarks: Article[]): void {
  if (!persistLocally() || typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(bookmarks));
  } catch {
    // Fail gracefully
  }
}

/**
 * Built-in topic ids that are currently selected.
 *
 * @param topics - All topics in the store.
 * @returns Ids for topics that were not added by the reader.
 */
function activeBuiltinIds(topics: Topic[]): string[] {
  return topics.filter((topic) => !topic.isCustom && topic.isActive).map((topic) => topic.id);
}

/**
 * Remembers which built-in topics are on, including while the shelf is remote.
 *
 * @param topics - All topics in the store.
 */
function rememberBuiltinSelection(topics: Topic[]): void {
  const stored = readPreferences(browserLocal());
  writePreferences(browserLocal(), {
    ...stored,
    activeBuiltinIds: activeBuiltinIds(topics),
  });
}

function loadPreviousUrls(): string[] {
  return readLocalShelf(browserLocal()).previousUrls;
}

interface DigestState {
  topics: Topic[];
  digest: Digest | null;
  status: Digest['status'];
  error: string | null;
  bookmarks: Article[];
  showBookmarksOnly: boolean;
  layout: DigestLayout;
  /** Light, dark, or match the system. */
  theme: ThemeChoice;
  pageCache: DigestPageCache;
  currentPage: number;
  pageNotice: string | null;
  windowDays: SearchWindowDays;
  language: BriefingLanguage;
  country: BriefingCountry;
  mutedSources: string[];
  newArticleUrls: string[];
  briefingSearch: string;
  audioRate: number;
  audioVoiceURI: string;
  audioScope: AudioScope;
  /** Guest shelves stay in this browser. Signed-in shelves are saved on the account. */
  accountMode: 'local' | 'remote';
  /** Page-1 URLs from the previous compile, used for the New badge. */
  previousUrls: string[];
  /** Shown when the account shelf could not be loaded or saved. */
  accountNotice: string | null;

  setTopics: (topics: Topic[]) => void;
  addCustomTopic: (label: string) => boolean;
  removeCustomTopic: (id: string) => void;
  toggleBookmark: (article: Article) => void;
  setShowBookmarksOnly: (show: boolean) => void;
  setDigest: (digest: Digest | null) => void;
  setStatus: (status: Digest['status']) => void;
  setError: (error: string | null) => void;
  setLayout: (layout: DigestLayout) => void;
  setTheme: (theme: ThemeChoice) => void;
  applyPageCache: (cache: DigestPageCache, source: 'network' | 'cache') => void;
  setWindowDays: (windowDays: SearchWindowDays) => void;
  setLanguage: (language: BriefingLanguage) => void;
  setCountry: (country: BriefingCountry) => void;
  setBriefingSearch: (briefingSearch: string) => void;
  toggleMutedSource: (source: string) => void;
  setAudioRate: (audioRate: number) => void;
  setAudioVoice: (audioVoiceURI: string) => void;
  setAudioScope: (audioScope: AudioScope) => void;
  replaceAccountShelf: (shelf: AccountShelf) => void;
  setAccountMode: (accountMode: 'local' | 'remote') => void;
  setAccountNotice: (accountNotice: string | null) => void;
  reset: () => void;
}

function browserSession(): Storage | undefined {
  return typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
}

function browserLocal(): Storage | undefined {
  return typeof localStorage === 'undefined' ? undefined : localStorage;
}

function viewFromCache(cache: DigestPageCache, source: 'network' | 'cache'): {
  digest: Digest | null;
  pageNotice: string | null;
  status: Digest['status'];
} {
  const entry = cache.pages[String(cache.currentPage)];
  if (entry && isEmptyDigestPage(entry)) {
    return { digest: null, pageNotice: EMPTY_PAGE_MESSAGE, status: 'ready' };
  }
  if (entry) {
    return {
      digest: { ...entry, isFromCache: source === 'cache' },
      pageNotice: null,
      status: 'ready',
    };
  }
  return { digest: null, pageNotice: null, status: 'idle' };
}

function initialPageState(): {
  pageCache: DigestPageCache;
  currentPage: number;
  digest: Digest | null;
  pageNotice: string | null;
  status: Digest['status'];
} {
  const restored = readDigestCache(browserSession());
  if (!restored) {
    return {
      pageCache: emptyPageCache(''),
      currentPage: 1,
      digest: null,
      pageNotice: null,
      status: 'idle',
    };
  }
  return {
    pageCache: restored,
    currentPage: restored.currentPage,
    ...viewFromCache(restored, 'cache'),
  };
}

/**
 * Zustand store for managing the application's global state including topics,
 * custom user-defined topics, bookmarks, current digest, and generation status.
 */
export const useDigestStore = create<DigestState>((set, get) => {
  const preferences = readPreferences(browserLocal());
  const { activeBuiltinIds: savedBuiltinIds, ...storedPreferences } = preferences;
  applyDocumentTheme(preferences.theme);
  const savePreferences = (partial: Partial<ReaderPreferences>) => {
    const current = get();
    const next: ReaderPreferences = {
      windowDays: current.windowDays,
      language: current.language,
      country: current.country,
      mutedSources: current.mutedSources,
      audioRate: current.audioRate,
      audioVoiceURI: current.audioVoiceURI,
      audioScope: current.audioScope,
      theme: current.theme,
      activeBuiltinIds: activeBuiltinIds(current.topics),
      ...partial,
    };
    if (persistLocally()) {
      writePreferences(browserLocal(), next);
    } else {
      const stored = readPreferences(browserLocal());
      writePreferences(browserLocal(), {
        ...stored,
        audioVoiceURI: next.audioVoiceURI,
        theme: next.theme,
        activeBuiltinIds: next.activeBuiltinIds,
      });
    }
    const statePartial: Partial<DigestState> = {};
    if (partial.windowDays !== undefined) statePartial.windowDays = partial.windowDays;
    if (partial.language !== undefined) statePartial.language = partial.language;
    if (partial.country !== undefined) statePartial.country = partial.country;
    if (partial.mutedSources !== undefined) statePartial.mutedSources = partial.mutedSources;
    if (partial.audioRate !== undefined) statePartial.audioRate = partial.audioRate;
    if (partial.audioVoiceURI !== undefined) statePartial.audioVoiceURI = partial.audioVoiceURI;
    if (partial.audioScope !== undefined) statePartial.audioScope = partial.audioScope;
    if (partial.theme !== undefined) statePartial.theme = partial.theme;
    set(statePartial);
  };
  return {
  topics: topicsFromShelf(loadCustomTopics(), savedBuiltinIds),
  ...initialPageState(),
  error: null,
  layout: readLayout(browserLocal()),
  bookmarks: loadBookmarks(),
  showBookmarksOnly: false,
  ...storedPreferences,
  newArticleUrls: [],
  briefingSearch: '',
  accountMode: 'local',
  previousUrls: loadPreviousUrls(),
  accountNotice: null,

  setTopics: (topics) => {
    saveCustomTopics(topics);
    rememberBuiltinSelection(topics);
    set({ topics });
  },

  addCustomTopic: (label: string): boolean => {
    const trimmed = cleanTopicLabel(label);
    if (!trimmed) return false;

    const currentTopics = get().topics;
    if (currentTopics.filter((topic) => topic.isCustom).length >= MAX_CUSTOM_TOPICS) {
      return false;
    }
    const exists = currentTopics.some(
      (t) => t.label.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) return false;

    const newTopic: Topic = {
      id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`,
      label: trimmed,
      query: trimmed.toLowerCase(),
      isActive: true,
      isCustom: true,
    };

    const nextTopics = [...currentTopics, newTopic];
    saveCustomTopics(nextTopics);
    rememberBuiltinSelection(nextTopics);
    set({ topics: nextTopics });
    return true;
  },

  removeCustomTopic: (id: string): void => {
    const currentTopics = get().topics;
    const activeCount = currentTopics.filter((t) => t.isActive).length;
    const target = currentTopics.find((t) => t.id === id);

    let nextTopics = currentTopics.filter((t) => t.id !== id);
    if (target?.isActive && activeCount <= 1) {
      nextTopics = nextTopics.map((t, idx) => (idx === 0 ? { ...t, isActive: true } : t));
    }

    saveCustomTopics(nextTopics);
    rememberBuiltinSelection(nextTopics);
    set({ topics: nextTopics });
  },

  toggleBookmark: (article: Article): void => {
    const current = get().bookmarks;
    const exists = current.some((a) => a.id === article.id);
    const next = exists
      ? current.filter((a) => a.id !== article.id)
      : [...current, article].slice(-MAX_BOOKMARKS);
    saveBookmarks(next);
    set({ bookmarks: next });
  },

  setShowBookmarksOnly: (show: boolean) => set({ showBookmarksOnly: show }),
  setDigest: (digest) => set({ digest }),
  setStatus: (status) => set({ status }),
  setError: (error) => set({ error }),
  setLayout: (layout) => {
    if (persistLocally()) {
      writeLayout(browserLocal(), layout);
    }
    set({ layout });
  },
  setTheme: (theme) => {
    savePreferences({ theme });
    applyDocumentTheme(theme);
  },
  applyPageCache: (cache, source) => {
    writeDigestCache(browserSession(), cache);
    let newArticleUrls = get().newArticleUrls;
    if (source === 'network' && cache.currentPage === 1) {
      const entry = cache.pages[String(cache.currentPage)];
      if (entry && !isEmptyDigestPage(entry)) {
        const urls = entry.items.map((item) => item.article.url).slice(0, 50);
        const fresh = freshBriefingUrls(urls, get().previousUrls);
        if (persistLocally()) {
          try {
            browserLocal()?.setItem(PREVIOUS_URLS_KEY, JSON.stringify(urls));
          } catch {
            // The badges can wait until the next successful write.
          }
        }
        newArticleUrls = fresh;
        set({
          pageCache: cache,
          currentPage: cache.currentPage,
          error: null,
          newArticleUrls,
          previousUrls: urls,
          ...viewFromCache(cache, source),
        });
        return;
      }
    }
    set({
      pageCache: cache,
      currentPage: cache.currentPage,
      error: null,
      newArticleUrls,
      ...viewFromCache(cache, source),
    });
  },
  setWindowDays: (windowDays) => savePreferences({ windowDays }),
  setLanguage: (language) => savePreferences({ language }),
  setCountry: (country) => savePreferences({ country }),
  setBriefingSearch: (briefingSearch) => set({ briefingSearch }),
  toggleMutedSource: (source) => {
    savePreferences({ mutedSources: toggleNamedSource(get().mutedSources, source) });
  },
  setAudioRate: (audioRate) => savePreferences({ audioRate }),
  setAudioVoice: (audioVoiceURI) => savePreferences({ audioVoiceURI }),
  setAudioScope: (audioScope) => savePreferences({ audioScope }),
  replaceAccountShelf: (shelf) => {
    shelfMode = 'remote';
    const voice = get().audioVoiceURI;
    const topics = topicsFromShelf(shelf.customTopics, shelf.preferences.activeBuiltinIds);
    const stored = readPreferences(browserLocal());
    writePreferences(browserLocal(), {
      ...stored,
      theme: shelf.preferences.theme,
      activeBuiltinIds: shelf.preferences.activeBuiltinIds,
      audioVoiceURI: voice,
    });
    applyDocumentTheme(shelf.preferences.theme);
    set({
      accountMode: 'remote',
      topics,
      bookmarks: shelf.bookmarks,
      layout: shelf.layout,
      theme: shelf.preferences.theme,
      previousUrls: shelf.previousUrls,
      windowDays: shelf.preferences.windowDays,
      language: shelf.preferences.language,
      country: shelf.preferences.country,
      mutedSources: shelf.preferences.mutedSources,
      audioRate: shelf.preferences.audioRate,
      audioScope: shelf.preferences.audioScope,
      audioVoiceURI: voice,
      accountNotice: null,
    });
  },
  setAccountMode: (accountMode) => {
    shelfMode = accountMode;
    set({ accountMode });
  },
  setAccountNotice: (accountNotice) => set({ accountNotice }),
  reset: () => {
    clearDigestCache(browserSession());
    set({
      digest: null,
      status: 'idle',
      error: null,
      showBookmarksOnly: false,
      pageNotice: null,
      currentPage: 1,
      pageCache: emptyPageCache(''),
      newArticleUrls: [],
    });
  },
};});
