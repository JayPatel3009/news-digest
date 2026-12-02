import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAccountSync } from './useAccountSync';
import { useDigestStore } from '../store/digestStore';

const auth = vi.hoisted(() => ({
  session: {
    data: null as { user: { id: string; email: string } } | null,
    isPending: true,
  },
}));

vi.mock('../auth-client', () => ({
  authClient: {
    useSession: () => auth.session,
  },
}));

function SyncProbe() {
  useAccountSync();
  return null;
}

describe('useAccountSync', () => {
  beforeEach(() => {
    localStorage.clear();
    auth.session.isPending = true;
    auth.session.data = null;
    useDigestStore.getState().setAccountMode('local');
    useDigestStore.getState().setAccountNotice(null);
  });

  afterEach(() => {
    useDigestStore.getState().setAccountMode('local');
    vi.unstubAllGlobals();
  });

  it('copies this browser shelf once after sign-in', async () => {
    localStorage.setItem('saved_articles', JSON.stringify([{
      id: 'kept',
      title: 'Kept',
      description: null,
      url: 'https://example.com/kept',
      sourceName: 'Example',
      publishedAt: '2026-05-10T00:00:00.000Z',
      topicId: 'tech',
    }]));
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'POST') {
        const sent = JSON.parse(String(init.body)) as { bookmarks: { id: string }[] };
        return {
          ok: true,
          json: async () => ({
            preferences: { windowDays: 7, language: 'en', country: 'any', mutedSources: [], audioRate: 1, audioScope: 'top5' },
            customTopics: [],
            bookmarks: sent.bookmarks,
            layout: 'classic',
            previousUrls: [],
            importedLocal: true,
          }),
        };
      }
      return { ok: true, json: async () => ({}) };
    });
    vi.stubGlobal('fetch', fetchMock);

    const view = render(<SyncProbe />);
    expect(fetchMock).not.toHaveBeenCalled();

    auth.session.isPending = false;
    auth.session.data = { user: { id: 'user-1', email: 'reader@example.com' } };
    view.rerender(<SyncProbe />);

    await waitFor(() => {
      expect(useDigestStore.getState().bookmarks.map((item) => item.id)).toEqual(['kept']);
    });
    expect(useDigestStore.getState().accountMode).toBe('remote');
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: 'POST' });
  });
});
