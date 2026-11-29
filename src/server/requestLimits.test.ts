import { describe, expect, it } from 'vitest';
import {
  MAX_BODY_BYTES,
  allowRequest,
  bodyWithinLimit,
  newsCacheKey,
  parseCountryParam,
  parseLanguageParam,
  parseNewsQuery,
  parseWindowParam,
  readNewsCache,
  resetRequestGuards,
  writeNewsCache,
  clampNewsPage,
} from './requestLimits';

describe('request limits', () => {
  it('rejects empty and oversized news queries', () => {
    expect(parseNewsQuery(null)).toBeNull();
    expect(parseNewsQuery('  ')).toBeNull();
    expect(parseNewsQuery(' climate ')).toBe('climate');
    expect(parseNewsQuery('a'.repeat(81))).toBeNull();
  });

  it('accepts only the three search windows and the known languages', () => {
    expect(parseWindowParam(null)).toBe(7);
    expect(parseWindowParam('1')).toBe(1);
    expect(parseWindowParam(3)).toBe(3);
    expect(parseWindowParam('2')).toBeNull();
    expect(parseLanguageParam(null)).toBe('en');
    expect(parseLanguageParam('ES')).toBe('es');
    expect(parseLanguageParam('xx')).toBeNull();
    expect(parseCountryParam('')).toBe('any');
    expect(parseCountryParam('NZ')).toBe('nz');
    expect(parseCountryParam('zz')).toBeNull();
  });

  it('caps the news page and the JSON body', () => {
    expect(clampNewsPage(undefined)).toBe(1);
    expect(clampNewsPage(4)).toBe(4);
    expect(clampNewsPage(99)).toBe(5);
    expect(bodyWithinLimit({ ok: true })).toBe(true);
    expect(bodyWithinLimit({ blob: 'x'.repeat(MAX_BODY_BYTES) })).toBe(false);
  });

  it('rate-limits a bucket and then opens a new window', () => {
    resetRequestGuards();
    expect(allowRequest('news:test', 2, 1_000)).toBe(true);
    expect(allowRequest('news:test', 2, 1_100)).toBe(true);
    expect(allowRequest('news:test', 2, 1_200)).toBe(false);
    expect(allowRequest('news:test', 2, 1_000 + 60_000)).toBe(true);
  });

  it('reuses a news payload until the cache expires', () => {
    resetRequestGuards();
    const key = newsCacheKey({
      query: 'ai',
      page: 1,
      pageSize: 10,
      windowDays: 7,
      language: 'en',
      country: 'any',
    });
    writeNewsCache(key, { articles: [{ title: 'One' }] }, 5_000);
    expect(readNewsCache(key, 5_100)).toEqual({ articles: [{ title: 'One' }] });
    expect(readNewsCache(key, 5_000 + 5 * 60 * 1000)).toBeNull();
  });
});
