import { describe, expect, it } from 'vitest';
import { mergeImportedShelf, parseAccountShelf, parseBookmarks, readLocalShelf } from './accountShelf';
import type { Article } from '../domain/index';

const article = (id: string): Article => ({
  id,
  title: `Story ${id}`,
  description: null,
  url: `https://example.com/${id}`,
  sourceName: 'Example',
  publishedAt: '2026-05-10T00:00:00.000Z',
  topicId: 'tech',
});

describe('accountShelf', () => {
  it('drops unsafe bookmark links and keeps a valid story', () => {
    const bookmarks = parseBookmarks([
      article('a'),
      { ...article('b'), url: 'javascript:alert(1)' },
    ]);
    expect(bookmarks.map((item) => item.id)).toEqual(['a']);
  });

  it('reads an empty browser shelf', () => {
    const shelf = readLocalShelf(undefined);
    expect(shelf.bookmarks).toEqual([]);
    expect(shelf.preferences.windowDays).toBe(7);
    expect(shelf.importedLocal).toBe(false);
  });

  it('imports a browser shelf once and ignores a second browser', () => {
    const first = parseAccountShelf({
      bookmarks: [article('local')],
      customTopics: [{ id: 'custom-1', label: 'Robotics', query: 'robotics', isActive: true }],
      preferences: { windowDays: 1, language: 'en', country: 'nz' },
      layout: 'newsprint',
      previousUrls: ['https://example.com/old'],
    });
    expect(first).not.toBeNull();
    if (!first) {
      return;
    }
    const imported = mergeImportedShelf(null, first);
    expect(imported.importedLocal).toBe(true);
    expect(imported.bookmarks[0]?.id).toBe('local');
    expect(imported.layout).toBe('newsprint');
    expect(imported.preferences.windowDays).toBe(1);

    const second = parseAccountShelf({ bookmarks: [article('other')] });
    expect(second).not.toBeNull();
    if (!second) {
      return;
    }
    const again = mergeImportedShelf(imported, second);
    expect(again.bookmarks.map((item) => item.id)).toEqual(['local']);
  });

  it('rejects a shelf that is not an object', () => {
    expect(parseAccountShelf([])).toBeNull();
    expect(parseAccountShelf(null)).toBeNull();
  });
});
