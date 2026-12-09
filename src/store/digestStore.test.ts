import { beforeEach, describe, expect, it } from 'vitest';
import { useDigestStore } from './digestStore';
import { parseAccountShelf, shelfFromState } from '../utils/accountShelf';
import { defaultActiveBuiltinIds, topicsFromShelf } from '../utils/builtinTopics';

describe('digestStore account shelf', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.dataset.theme = 'light';
    useDigestStore.getState().setAccountMode('local');
    useDigestStore.getState().setTopics(topicsFromShelf([], defaultActiveBuiltinIds()));
    useDigestStore.getState().setTheme('light');
  });

  it('restores built-in topics and theme instead of resetting to Technology and AI', () => {
    useDigestStore.getState().setTheme('dark');
    useDigestStore.getState().setTopics(
      topicsFromShelf(
        [{ id: 'custom-1', label: 'Robotics', query: 'robotics', isActive: true, isCustom: true }],
        ['finance'],
      ),
    );
    const shelf = shelfFromState(useDigestStore.getState());

    useDigestStore.getState().setTheme('light');
    useDigestStore.getState().setTopics(topicsFromShelf([], defaultActiveBuiltinIds()));
    useDigestStore.getState().replaceAccountShelf(shelf);

    const state = useDigestStore.getState();
    expect(state.theme).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(state.topics.find((topic) => topic.id === 'finance')?.isActive).toBe(true);
    expect(state.topics.find((topic) => topic.id === 'tech')?.isActive).toBe(false);
    expect(state.topics.find((topic) => topic.id === 'custom-1')?.label).toBe('Robotics');
  });

  it('keeps Technology and AI when an older account has no saved topic list', () => {
    useDigestStore.getState().setTopics(topicsFromShelf([], ['finance']));
    const shelf = parseAccountShelf({
      preferences: { windowDays: 1 },
      customTopics: [],
      layout: 'classic',
    });
    expect(shelf).not.toBeNull();
    if (!shelf) {
      return;
    }
    useDigestStore.getState().replaceAccountShelf(shelf);
    const active = useDigestStore.getState().topics.filter((topic) => topic.isActive).map((topic) => topic.id);
    expect(active).toEqual(['tech', 'ai']);
    expect(useDigestStore.getState().theme).toBe('light');
  });
});
