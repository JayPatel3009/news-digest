import { describe, expect, it } from 'vitest';
import type { DigestItem } from '../domain/index';
import { newsprintColumnCount, packNewsprintColumns, storyWeight } from './packNewsprintColumns';

function story(id: string, title: string): DigestItem {
  return {
    article: {
      id,
      title,
      description: null,
      url: `https://example.com/${id}`,
      sourceName: 'Example',
      publishedAt: '2026-11-30T00:00:00.000Z',
      topicId: 'tech',
    },
    relevanceScore: 80,
    aiReason: 'Because',
  };
}

describe('packNewsprintColumns', () => {
  it('uses a fourth column only when every column can hold two stories', () => {
    expect(newsprintColumnCount(6, 4)).toBe(3);
    expect(newsprintColumnCount(8, 4)).toBe(4);
    expect(newsprintColumnCount(2, 3)).toBe(2);
    expect(newsprintColumnCount(0, 3)).toBe(0);
  });

  it('gives a long story its own lighter column', () => {
    const short = story('short', 'Brief');
    const long = story('long', 'A'.repeat(400));
    const another = story('next', 'Next');
    const columns = packNewsprintColumns([short, long, another], 2, storyWeight);

    const longColumn = columns.find((column) => column.some((item) => item.article.id === 'long'));
    const shortColumn = columns.find((column) => column.some((item) => item.article.id === 'short'));

    expect(columns).toHaveLength(2);
    expect(longColumn).not.toBe(shortColumn);
    expect(columns.flat()).toHaveLength(3);
  });

  it('does not open an empty column', () => {
    const columns = packNewsprintColumns([story('only', 'Only')], 3, storyWeight);
    expect(columns).toEqual([[expect.objectContaining({ article: expect.objectContaining({ id: 'only' }) })]]);
  });
});
