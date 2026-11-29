import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Article } from '../domain/index';
import { fetchArticles, RateLimitError } from '../adapters/NewsAdapter';
import { summarise } from '../adapters/GeminiAdapter';
import { useDigest } from './useDigest';
import { useDigestStore } from '../store/digestStore';
import { emptyPageCache } from '../utils/digestCache';

vi.mock('../adapters/NewsAdapter', () => {
  class RateLimitError extends Error {
    constructor() {
      super('News rate limit exceeded. Please try again later.');
      this.name = 'RateLimitError';
    }
  }

  return {
    fetchArticles: vi.fn(),
    RateLimitError,
  };
});

vi.mock('../adapters/GeminiAdapter', () => ({
  summarise: vi.fn(),
  GeminiParseError: class GeminiParseError extends Error {},
  GeminiLimitError: class GeminiLimitError extends Error {},
}));

function article(id: string, topicId: string): Article {
  return {
    id,
    title: id,
    description: 'A story',
    url: `https://example.com/${id}`,
    sourceName: 'Example',
    publishedAt: '2026-11-27T00:00:00.000Z',
    topicId,
  };
}

describe('useDigest paging', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.mocked(fetchArticles).mockReset();
    vi.mocked(summarise).mockReset();
    useDigestStore.setState({
      digest: null,
      status: 'idle',
      error: null,
      pageNotice: null,
      currentPage: 1,
      pageCache: emptyPageCache(''),
      showBookmarksOnly: false,
      windowDays: 7,
      language: 'en',
      country: 'any',
      topics: [
        { id: 'tech', label: 'Technology', query: 'technology', isActive: true },
        { id: 'ai', label: 'AI', query: 'artificial intelligence', isActive: false },
      ],
    });

    vi.mocked(fetchArticles).mockImplementation(async (topic, page = 1) => [
      article(`${topic.id}-p${page}`, topic.id),
    ]);
    vi.mocked(summarise).mockImplementation(async (articles) => ({
      executiveSummary: 'Summary',
      items: articles.map((item) => ({
        articleId: item.id,
        relevanceScore: 80,
        aiReason: 'Because',
      })),
    }));
  });

  it('keeps visited pages in cache and does not request them again', async () => {
    const { result } = renderHook(() => useDigest());

    await act(async () => {
      await result.current.generate();
    });
    await act(async () => {
      await result.current.openPage(2);
    });

    const pageTwoId = useDigestStore.getState().digest?.id;
    expect(fetchArticles).toHaveBeenCalledTimes(2);
    expect(summarise).toHaveBeenCalledTimes(2);

    await act(async () => {
      await result.current.openPage(1);
    });
    await act(async () => {
      await result.current.openPage(2);
    });

    expect(fetchArticles).toHaveBeenCalledTimes(2);
    expect(summarise).toHaveBeenCalledTimes(2);
    expect(useDigestStore.getState().digest?.id).toBe(pageTwoId);
    expect(useDigestStore.getState().currentPage).toBe(2);
  });

  it('stays on the loaded page when the next page hits the rate limit', async () => {
    const { result } = renderHook(() => useDigest());

    await act(async () => {
      await result.current.generate();
    });
    const pageOneId = useDigestStore.getState().digest?.id;

    vi.mocked(fetchArticles).mockRejectedValue(new RateLimitError());
    await act(async () => {
      await result.current.openPage(2);
    });

    const state = useDigestStore.getState();
    expect(state.currentPage).toBe(1);
    expect(state.digest?.id).toBe(pageOneId);
    expect(state.pageCache.pages['2']).toBeUndefined();
    expect(state.error).toMatch(/rate limit/i);
    expect(state.status).toBe('error');
  });

  it('asks for about 10 stories across the active topics', async () => {
    useDigestStore.setState({
      topics: [
        { id: 'tech', label: 'Technology', query: 'technology', isActive: true },
        { id: 'ai', label: 'AI', query: 'artificial intelligence', isActive: true },
      ],
    });
    const { result } = renderHook(() => useDigest());

    await act(async () => {
      await result.current.generate();
    });

    expect(fetchArticles).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'tech' }),
      1,
      5,
      expect.objectContaining({ windowDays: 7, language: 'en', country: 'any' }),
    );
    expect(fetchArticles).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'ai' }),
      1,
      5,
      expect.objectContaining({ windowDays: 7 }),
    );
    expect(useDigestStore.getState().digest?.items).toHaveLength(2);
  });

  it('records an empty page without treating it as a failure', async () => {
    const { result } = renderHook(() => useDigest());

    await act(async () => {
      await result.current.generate();
    });
    vi.mocked(fetchArticles).mockResolvedValue([]);

    await act(async () => {
      await result.current.openPage(2);
    });
    await act(async () => {
      await result.current.openPage(2);
    });

    const state = useDigestStore.getState();
    expect(state.pageCache.pages['2']).toEqual({ empty: true });
    expect(state.pageNotice).toMatch(/No more stories/i);
    expect(state.status).toBe('ready');
    expect(fetchArticles).toHaveBeenCalledTimes(2);
  });

  it('keeps the briefing when the model cites an unknown article', async () => {
    vi.mocked(summarise).mockResolvedValue({
      executiveSummary: 'Summary',
      items: [
        { articleId: 'missing', relevanceScore: 99, aiReason: 'Invented' },
        { articleId: 'tech-p1', relevanceScore: 70, aiReason: 'Because' },
      ],
    });
    const { result } = renderHook(() => useDigest());

    await act(async () => {
      await result.current.generate();
    });

    const items = useDigestStore.getState().digest?.items ?? [];
    expect(items).toHaveLength(1);
    expect(items[0]?.article.id).toBe('tech-p1');
    expect(useDigestStore.getState().status).toBe('ready');
  });
});
