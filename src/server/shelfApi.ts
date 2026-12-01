import type { AccountShelf } from '../utils/accountShelf';
import { mergeImportedShelf, parseAccountShelf } from '../utils/accountShelf';
import type { JsonResult } from './digestApi';
import {
  ACCOUNT_RATE_LIMIT_MESSAGE,
  ACCOUNT_REQUIRED_MESSAGE,
  INVALID_REQUEST_MESSAGE,
} from '../utils/userFacingError';

/**
 * Persistence for one reader's shelf. The HTTP layer never sees another user's row.
 */
export interface ShelfStore {
  /**
   * Loads the shelf for one account.
   *
   * @param userId - Session user id.
   * @returns The stored shelf, or null when this account has no row yet.
   */
  read(userId: string): Promise<AccountShelf | null>;
  /**
   * Replaces the saved stories and preferences for one account.
   * The import flag already stored for that account is kept.
   *
   * @param userId - Session user id.
   * @param shelf - Shelf to store.
   */
  write(userId: string, shelf: AccountShelf): Promise<void>;
  /**
   * Copies a browser shelf into the account when that has not happened yet.
   *
   * @param userId - Session user id.
   * @param incoming - Shelf from the browser.
   * @returns The shelf now stored for the account.
   */
  importLocal(userId: string, incoming: AccountShelf): Promise<AccountShelf>;
}

/**
 * In-memory shelf store for tests.
 *
 * @returns A store that keeps rows in a map.
 */
export function memoryShelfStore(): ShelfStore {
  const rows = new Map<string, AccountShelf>();
  return {
    async read(userId) {
      return rows.get(userId) ?? null;
    },
    async write(userId, shelf) {
      const current = rows.get(userId);
      rows.set(userId, { ...shelf, importedLocal: current?.importedLocal ?? false });
    },
    async importLocal(userId, incoming) {
      const merged = mergeImportedShelf(rows.get(userId) ?? null, incoming);
      rows.set(userId, merged);
      return merged;
    },
  };
}

/**
 * Handles one shelf request for a signed-in user.
 *
 * @param method - GET reads, PUT saves, POST imports this browser once.
 * @param userId - Session user id. Empty means the caller is signed out.
 * @param body - Parsed JSON for PUT and POST.
 * @param store - Shelf persistence.
 * @param allowed - False when this client is over the shelf rate limit.
 * @returns A JSON result. Rows are always limited to `userId`.
 */
export async function handleShelfHttp(
  method: string,
  userId: string,
  body: unknown,
  store: ShelfStore,
  allowed = true,
): Promise<JsonResult> {
  if (!allowed) {
    return { status: 429, body: { message: ACCOUNT_RATE_LIMIT_MESSAGE } };
  }
  if (!userId) {
    return { status: 401, body: { message: ACCOUNT_REQUIRED_MESSAGE } };
  }
  if (method === 'GET') {
    const shelf = (await store.read(userId)) ?? emptyImportedFalse();
    return { status: 200, body: shelf };
  }
  if (method === 'PUT') {
    const shelf = parseAccountShelf(body);
    if (!shelf) {
      return { status: 400, body: { message: INVALID_REQUEST_MESSAGE } };
    }
    await store.write(userId, shelf);
    const stored = await store.read(userId);
    return { status: 200, body: stored ?? shelf };
  }
  if (method === 'POST') {
    const incoming = parseAccountShelf(body);
    if (!incoming) {
      return { status: 400, body: { message: INVALID_REQUEST_MESSAGE } };
    }
    const shelf = await store.importLocal(userId, incoming);
    return { status: 200, body: shelf };
  }
  return { status: 405, body: { message: 'Method not allowed' } };
}

function emptyImportedFalse(): AccountShelf {
  return {
    preferences: {
      windowDays: 7,
      language: 'en',
      country: 'any',
      mutedSources: [],
      audioRate: 1,
      audioScope: 'top5',
    },
    customTopics: [],
    bookmarks: [],
    layout: 'classic',
    previousUrls: [],
    importedLocal: false,
  };
}
