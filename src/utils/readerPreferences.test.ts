import { describe, expect, it } from 'vitest';
import { cleanTopicLabel, freshBriefingUrls, readPreferences, rememberBriefingUrls, resolveTheme, toggleNamedSource } from './readerPreferences';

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
    expect(prefs.theme).toBe('light');
    expect(prefs.activeBuiltinIds).toEqual(['tech', 'ai']);
  });

  it('keeps a saved theme and an explicit built-in topic list', () => {
    const storage = {
      getItem: () => JSON.stringify({
        theme: 'dark',
        activeBuiltinIds: ['finance', 'not-a-topic', 'finance'],
      }),
    };
    const prefs = readPreferences(storage);
    expect(prefs.theme).toBe('dark');
    expect(prefs.activeBuiltinIds).toEqual(['finance']);
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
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
