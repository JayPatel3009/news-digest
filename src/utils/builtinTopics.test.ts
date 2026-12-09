import { describe, expect, it } from 'vitest';
import { defaultActiveBuiltinIds, sanitizeBuiltinIds, topicsFromShelf } from './builtinTopics';

describe('builtinTopics', () => {
  it('starts with Technology and AI', () => {
    expect(defaultActiveBuiltinIds()).toEqual(['tech', 'ai']);
  });

  it('drops unknown topic ids and keeps an explicit empty selection', () => {
    expect(sanitizeBuiltinIds(['finance', 'nope', 'finance'])).toEqual(['finance']);
    expect(sanitizeBuiltinIds([])).toEqual([]);
    expect(sanitizeBuiltinIds('finance')).toEqual([]);
  });

  it('turns the first built-in topic on when nothing is selected', () => {
    const topics = topicsFromShelf([], []);
    expect(topics.filter((topic) => topic.isActive).map((topic) => topic.id)).toEqual(['tech']);
  });

  it('applies a saved selection and keeps custom topics', () => {
    const topics = topicsFromShelf(
      [{ id: 'custom-1', label: 'Robotics', query: 'robotics', isActive: true, isCustom: true }],
      ['finance'],
    );
    expect(topics.find((topic) => topic.id === 'finance')?.isActive).toBe(true);
    expect(topics.find((topic) => topic.id === 'tech')?.isActive).toBe(false);
    expect(topics.find((topic) => topic.id === 'custom-1')?.isActive).toBe(true);
  });
});
