import { describe, expect, it } from 'vitest';
import { newsprintHeadlineClass } from './newsprintHeadline';

describe('newsprintHeadlineClass', () => {
  it('returns the same headline size every time for an article id', () => {
    expect(newsprintHeadlineClass('story-42')).toBe(newsprintHeadlineClass('story-42'));
    expect(newsprintHeadlineClass('story-42')).toMatch(/^text-/);
  });

  it('can assign different sizes to different articles', () => {
    const sizes = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => newsprintHeadlineClass(id)));
    expect(sizes.size).toBeGreaterThan(1);
  });
});