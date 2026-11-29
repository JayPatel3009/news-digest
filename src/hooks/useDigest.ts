import { useCallback } from 'react';
import { useDigestStore } from '../store/digestStore';
import { fetchArticles, RateLimitError } from '../adapters/NewsAdapter';
import { summarise } from '../adapters/GeminiAdapter';
import type { Article, Digest, DigestItem } from '../domain/index';
import {
  STORIES_PER_PAGE,
  cacheAfterLoad,
  cacheForTopics,
  pageSizeForTopicCount,
  shouldFetchPage,
  topicSignature,
} from '../utils/digestCache';
import { toUserFacingMessage } from '../utils/userFacingError';

interface LoadRequest {
  /** Page to open. Omit to compile page 1, or to refresh the page on screen. */
  page?: number;
  /** Replace a stored page instead of reusing it. */
  force?: boolean;
}

/**
 * Hook to orchestrate the full digest generation flow:
 * Fetching headlines -> Deduplicating -> AI Summarization -> Persistence.
 * Visited pages stay in the session cache and are shown again without another request.
 */
export function useDigest() {
  const digest = useDigestStore((state) => state.digest);
  const status = useDigestStore((state) => state.status);
  const error = useDigestStore((state) => state.error);
  const pageNotice = useDigestStore((state) => state.pageNotice);
  const currentPage = useDigestStore((state) => state.currentPage);
  const lastPage = useDigestStore((state) => state.pageCache.lastPage);
  const reset = useDigestStore((state) => state.reset);

  const run = useCallback(async (request?: LoadRequest) => {
    const state = useDigestStore.getState();
    const activeTopics = state.topics.filter((topic) => topic.isActive);
    if (activeTopics.length === 0) {
      return;
    }

    if (state.status === 'fetching' || state.status === 'summarising') {
      return;
    }

    const key = topicSignature(activeTopics.map((topic) => topic.id));
    const { cache: scoped, changed } = cacheForTopics(state.pageCache, key);
    const hasBriefing = state.digest !== null || state.pageNotice !== null;
    const force = request?.force === true || (request?.page === undefined && hasBriefing);
    const targetPage = changed
      ? (request?.page ?? 1)
      : (request?.page ?? (force ? state.currentPage : 1));
    const working = changed ? scoped : state.pageCache;

    if (!changed && !shouldFetchPage(working, targetPage, force)) {
      state.applyPageCache({ ...working, currentPage: targetPage }, 'cache');
      return;
    }

    state.setError(null);
    state.setStatus('fetching');

    try {
      const pageSize = pageSizeForTopicCount(activeTopics.length);
      const settled = await Promise.allSettled(
        activeTopics.map((topic) => fetchArticles(topic, targetPage, pageSize)),
      );

      const limitFailure = settled.find(
        (result): result is PromiseRejectedResult =>
          result.status === 'rejected' && result.reason instanceof RateLimitError,
      );
      if (limitFailure) {
        throw limitFailure.reason;
      }

      const articles: Article[] = [];
      const failures: unknown[] = [];
      for (const result of settled) {
        if (result.status === 'fulfilled') {
          articles.push(...result.value);
        } else {
          failures.push(result.reason);
        }
      }

      if (articles.length === 0 && failures.length > 0) {
        throw failures[0];
      }

      const seenUrls = new Set<string>();
      const dedupedArticles: Article[] = [];
      for (const article of articles) {
        if (!seenUrls.has(article.url)) {
          seenUrls.add(article.url);
          dedupedArticles.push(article);
        }
      }

      if (dedupedArticles.length === 0) {
        const next = cacheAfterLoad(working, targetPage, { type: 'empty' });
        useDigestStore.getState().applyPageCache(next, 'network');
        return;
      }

      useDigestStore.getState().setStatus('summarising');
      const summary = await summarise(
        dedupedArticles,
        activeTopics.map((topic) => topic.label),
      );

      const digestItems: DigestItem[] = summary.items.map((item) => {
        const article = dedupedArticles.find((candidate) => candidate.id === item.articleId);
        if (!article) {
          throw new Error(`AI returned unknown article ID: ${item.articleId}`);
        }
        return {
          article,
          relevanceScore: item.relevanceScore,
          aiReason: item.aiReason,
        };
      });

      const ranked = digestItems.sort((a, b) => b.relevanceScore - a.relevanceScore);
      const newDigest: Digest = {
        id: typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : Math.random().toString(36).substring(2, 11),
        createdAt: new Date().toISOString(),
        topicIds: activeTopics.map((topic) => topic.id),
        executiveSummary: summary.executiveSummary,
        items: ranked.slice(0, STORIES_PER_PAGE),
        status: 'ready',
        isFromCache: false,
      };

      const next = cacheAfterLoad(working, targetPage, {
        type: 'digest',
        digest: newDigest,
        fetchedCount: dedupedArticles.length,
      });
      useDigestStore.getState().applyPageCache(next, 'network');
    } catch (err: unknown) {
      useDigestStore.getState().setError(toUserFacingMessage(err));
      useDigestStore.getState().setStatus('error');
    }
  }, []);

  const generate = useCallback(() => run(), [run]);
  const openPage = useCallback((page: number) => {
    if (page < 1) {
      return;
    }
    return run({ page });
  }, [run]);

  return {
    digest,
    status,
    error,
    pageNotice,
    currentPage,
    isLastPage: lastPage !== null && currentPage >= lastPage,
    generate,
    openPage,
    reset,
  };
}
