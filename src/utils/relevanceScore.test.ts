import { describe, expect, it } from 'vitest';
import { clampRelevanceScore } from './relevanceScore';

describe('clampRelevanceScore', () => {
  it('keeps a normal score and clamps the rest', () => {
    expect(clampRelevanceScore(92.4)).toBe(92);
    expect(clampRelevanceScore(9)).toBe(9);
    expect(clampRelevanceScore(-4)).toBe(0);
    expect(clampRelevanceScore(140)).toBe(100);
    expect(clampRelevanceScore(Number.NaN)).toBe(0);
  });
});
