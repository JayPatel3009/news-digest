import { describe, expect, it } from 'vitest';
import type { DigestItem } from '../domain/index';
import { applySourcePolicy, clusterStories, presentDigest } from './presentStories';

function item(id: string, source: string, score: number, title: string): DigestItem {
  return {
    article: {
      id,
      title,
      description: null,
      url: `https://example.com/${id}`,
      sourceName: source,
      publishedAt: '2026-11-27T00:00:00.000Z',
      topicId: 'tech',
    },
    relevanceScore: score,
    aiReason: 'Because',
  };
}

describe('presentStories', () => {
  const stories = [
    item('1', 'BBC', 70, 'Climate treaty talks resume'),
    item('2', 'BBC', 60, 'Climate treaty faces delay'),
    item('3', 'BBC', 50, 'Markets close higher'),
    item('4', 'BBC', 40, 'Another market note'),
    item('5', 'Reuters', 90, 'Chip factory opens'),
  ];

  it('hides a muted publisher and caps the rest at three', () => {
    const visible = applySourcePolicy(stories, ['Reuters']);
    expect(visible.map((story) => story.article.id)).toEqual(['1', '2', '3']);
  });

  it('groups headlines that share a subject', () => {
    const groups = clusterStories(stories.filter((story) => story.article.id === '1' || story.article.id === '2' || story.article.id === '5'));
    const climate = groups.find((group) => group.some((story) => story.article.id === '1'));
    expect(climate?.map((story) => story.article.id)).toEqual(['1', '2']);
    expect(groups.some((group) => group.length === 1 && group[0]?.article.id === '5')).toBe(true);
  });

  it('searches before it groups', () => {
    const groups = presentDigest(stories, {
      search: 'chip',
      mutedSources: [],
    });
    expect(groups).toHaveLength(1);
    expect(groups[0]?.[0]?.article.id).toBe('5');
  });
});
