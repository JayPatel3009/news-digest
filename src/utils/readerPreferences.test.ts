import { describe, expect, it } from 'vitest';
import { cleanTopicLabel, freshBriefingUrls, readPreferences, rememberBriefingUrls, toggleNamedSource } from './readerPreferences';

function memory() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}

describe('readerPreferences', () => {
  it('falls back when storage is empty or broken', () => {
    expect(readPreferences(undefined).windowDays).toBe(7);
    expect(readPreferences({ getItem: () => '{not json' }).language).toBe('en');
  });

  it('keeps a valid window and drops an unknown language', () => {
    const storage = {
      getItem: () => JSON.stringify({ windowDays: 1, language: 'nope', country: 'nz', audioScope: 'full' }),
    };
    const prefs = readPreferences(storage);
    expect(prefs.windowDays).toBe(1);
    expect(prefs.language).toBe('en');
    expect(prefs.country).toBe('nz');
    expect(prefs.audioScope).toBe('full');
  });

  it('marks nothing when there is no previous briefing', () => {
    expect(freshBriefingUrls(['https://example.com/a'], [])).toEqual([]);
    expect(freshBriefingUrls(['https://example.com/b'], ['https://example.com/a'])).toEqual([
      'https://example.com/b',
    ]);
  });

  it('marks only URLs that were absent from the previous briefing', () => {
    const storage = memory();
    expect(rememberBriefingUrls(['https://example.com/a'], storage)).toEqual([]);
    expect(rememberBriefingUrls(['https://example.com/a', 'https://example.com/b'], storage)).toEqual([
      'https://example.com/b',
    ]);
  });

  it('toggles a hidden publisher', () => {
    expect(toggleNamedSource(['BBC'], 'bbc')).toEqual([]);
    expect(toggleNamedSource(['BBC'], 'Reuters')).toEqual(['BBC', 'Reuters']);
    expect(cleanTopicLabel('  Robotics  ')).toBe('Robotics');
    expect(cleanTopicLabel('')).toBeNull();
    expect(cleanTopicLabel('a'.repeat(81))).toBeNull();
  });
});
