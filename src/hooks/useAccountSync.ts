import { useEffect, useRef } from 'react';
import { authClient } from '../auth-client';
import { useDigestStore } from '../store/digestStore';
import { parseAccountShelf, readLocalShelf, shelfFromState, writeLocalShelf } from '../utils/accountShelf';
import { ACCOUNT_UNAVAILABLE_MESSAGE } from '../utils/userFacingError';

/** How long to wait before writing a shelf change to the account. */
export const ACCOUNT_SAVE_DELAY_MS = 400;

/**
 * Loads the account shelf after sign-in and writes later changes back.
 * The digest cache in sessionStorage is left alone.
 */
export function useAccountSync(): void {
  const { data, isPending } = authClient.useSession();
  const userId = data?.user?.id ?? null;
  const appliedFor = useRef<string | null>(null);

  useEffect(() => {
    if (isPending) {
      return;
    }
    if (!userId) {
      const state = useDigestStore.getState();
      if (state.accountMode === 'remote') {
        writeLocalShelf(browserStorage(), shelfFromState(state), state.audioVoiceURI);
        state.setAccountMode('local');
      }
      appliedFor.current = null;
      return;
    }
    if (appliedFor.current === userId) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch('/api/shelf', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(readLocalShelf(browserStorage())),
        });
        if (cancelled) {
          return;
        }
        if (!response.ok) {
          useDigestStore.getState().setAccountNotice(ACCOUNT_UNAVAILABLE_MESSAGE);
          return;
        }
        const shelf = parseAccountShelf(await response.json() as unknown);
        if (!shelf || cancelled) {
          if (!cancelled) {
            useDigestStore.getState().setAccountNotice(ACCOUNT_UNAVAILABLE_MESSAGE);
          }
          return;
        }
        useDigestStore.getState().replaceAccountShelf(shelf);
        appliedFor.current = userId;
      } catch {
        if (!cancelled) {
          useDigestStore.getState().setAccountNotice(ACCOUNT_UNAVAILABLE_MESSAGE);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isPending, userId]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = useDigestStore.subscribe((state, previous) => {
      if (state.accountMode !== 'remote') {
        return;
      }
      if (JSON.stringify(shelfFromState(state)) === JSON.stringify(shelfFromState(previous))) {
        return;
      }
      if (timer) {
        clearTimeout(timer);
      }
      timer = setTimeout(() => {
        const current = useDigestStore.getState();
        if (current.accountMode !== 'remote') {
          return;
        }
        void fetch('/api/shelf', {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(shelfFromState(current)),
        }).then((response) => {
          if (!response.ok) {
            useDigestStore.getState().setAccountNotice(ACCOUNT_UNAVAILABLE_MESSAGE);
          }
        }).catch(() => {
          useDigestStore.getState().setAccountNotice(ACCOUNT_UNAVAILABLE_MESSAGE);
        });
      }, ACCOUNT_SAVE_DELAY_MS);
    });
    return () => {
      unsubscribe();
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, []);
}

function browserStorage(): Storage | undefined {
  return typeof localStorage === 'undefined' ? undefined : localStorage;
}
