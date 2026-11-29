import { describe, expect, it } from 'vitest';
import type { Digest } from '../domain/index';
import {
  cacheAfterLoad,
  cacheForTopics,
  emptyPageCache,
  pageSizeForTopicCount,
  parseDigestCache,
  parseNewsPage,
  parseNewsPageSize,
  shouldFetchPage,
  topicSignature,
} from './digestCache';

function sampleDigest(id: string): Digest {
  return {
    id,
    createdAt: '2026-11-27T00:00:00.000Z',
    topicIds: ['tech'],
    executiveSummary: 'A short briefing.',
    items: [
      {
        article: {
          id: `${id}-a`,
          title: 'Headline',
          description: null,
          url: 'https://example.com/story',
          sourceName: 'Example',
          publishedAt: '2026-11-27T00:00:00.000Z',
          topicId: 'tech',
        },
        relevanceScore: 80,
        aiReason: 'It matters.',
      },
    ],
    status: 'ready',
    isFromCache: false,
  };
}

describe('digestCache', () => {
  it('sizes each topic so a page stays near 10 stories', () => {
    expect(pageSizeForTopicCount(1)).toBe(10);
    expect(pageSizeForTopicCount(2)).toBe(5);
    expect(pageSizeForTopicCount(3)).toBe(4);
    expect(pageSizeForTopicCount(10)).toBe(1);
    expect(topicSignature(['ai', 'tech'])).toBe('ai|tech');
  });

  it('falls back when the page query is missing or invalid', () => {
    expect(parseNewsPage(null)).toBe(1);
    expect(parseNewsPage('0')).toBe(1);
    expect(parseNewsPage('2.5')).toBe(1);
    expect(parseNewsPage('3')).toBe(3);
    expect(parseNewsPage('99')).toBe(5);
    expect(parseNewsPageSize(null)).toBe(10);
    expect(parseNewsPageSize('20')).toBe(10);
    expect(parseNewsPageSize('5')).toBe(5);
  });

  it('reuses a stored page and still refetches when asked', () => {
    const digest = sampleDigest('page-1');
    const cache = cacheAfterLoad(emptyPageCache('tech'), 1, {
      type: 'digest',
      digest,
      fetchedCount: 10,
    });

    expect(shouldFetchPage(cache, 1, false)).toBe(false);
    expect(shouldFetchPage(cache, 2, false)).toBe(true);
    expect(shouldFetchPage(cache, 1, true)).toBe(true);
  });

  it('does not store a rate limit as an empty page', () => {
    const digest = sampleDigest('page-1');
    const saved = cacheAfterLoad(emptyPageCache('tech'), 1, {
      type: 'digest',
      digest,
      fetchedCount: 10,
    });
    const afterLimit = cacheAfterLoad(saved, 2, { type: 'limit' });

    expect(afterLimit).toEqual(saved);
    expect(afterLimit.pages['2']).toBeUndefined();
    expect(afterLimit.currentPage).toBe(1);
  });

  it('remembers an empty page so it is not requested again', () => {
    const cache = cacheAfterLoad(emptyPageCache('tech'), 2, { type: 'empty' });

    expect(cache.pages['2']).toEqual({ empty: true });
    expect(cache.lastPage).toBe(2);
    expect(shouldFetchPage(cache, 2, false)).toBe(false);
  });

  it('loads a pre-paging briefing as page 1', () => {
    const legacy = sampleDigest('legacy');
    legacy.topicIds = ['ai', 'tech'];
    const cache = parseDigestCache(JSON.stringify(legacy));

    expect(cache?.currentPage).toBe(1);
    expect(cache?.topicKey).toBe('ai|tech');
    expect(cache?.pages['1']).toMatchObject({ id: 'legacy', isFromCache: true });
  });

  it('drops stored pages when the topics change', () => {
    const saved = cacheAfterLoad(emptyPageCache('tech'), 1, {
      type: 'digest',
      digest: sampleDigest('page-1'),
      fetchedCount: 10,
    });
    const next = cacheForTopics(saved, 'ai|tech');

    expect(next.changed).toBe(true);
    expect(next.cache.pages).toEqual({});
    expect(cacheForTopics(saved, 'tech').changed).toBe(false);
  });
});
