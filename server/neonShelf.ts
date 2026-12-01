import { neon } from '@neondatabase/serverless';
import type { AccountShelf } from '../src/utils/accountShelf';
import { mergeImportedShelf, parseAccountShelf } from '../src/utils/accountShelf';
import type { ShelfStore } from '../src/server/shelfApi';

type Sql = ReturnType<typeof neon>;

let sqlClient: Sql | null = null;

function sql(): Sql | null {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    return null;
  }
  if (!sqlClient) {
    sqlClient = neon(connectionString);
  }
  return sqlClient;
}

/**
 * Whether the shelf can talk to Postgres.
 *
 * @returns True when `DATABASE_URL` is set.
 */
export function shelfDatabaseReady(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/**
 * Neon-backed shelf. Each query includes the session user id.
 *
 * @returns The store, or null when the database URL is missing.
 */
export function neonShelfStore(): ShelfStore | null {
  const query = sql();
  if (!query) {
    return null;
  }
  const store: ShelfStore = {
    read(userId) {
      return readShelf(query, userId);
    },
    async write(userId, shelf) {
      const current = await readShelf(query, userId);
      await upsert(query, userId, { ...shelf, importedLocal: current?.importedLocal ?? false });
    },
    async importLocal(userId, incoming) {
      const existing = await readShelf(query, userId);
      const merged = mergeImportedShelf(existing, incoming);
      await upsert(query, userId, merged);
      return merged;
    },
  };
  return store;
}

async function readShelf(query: Sql, userId: string): Promise<AccountShelf | null> {
  const rows: unknown = await query.query(
    `SELECT preferences, custom_topics, bookmarks, layout, previous_urls, imported_local
     FROM reader_shelf WHERE user_id = $1`,
    [userId],
  );
  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }
  const first: unknown = rows[0];
  if (!first || typeof first !== 'object' || Array.isArray(first)) {
    return null;
  }
  const row = first as Record<string, unknown>;
  return parseAccountShelf({
    preferences: row.preferences,
    customTopics: row.custom_topics,
    bookmarks: row.bookmarks,
    layout: row.layout,
    previousUrls: row.previous_urls,
    importedLocal: row.imported_local,
  });
}

async function upsert(query: Sql, userId: string, shelf: AccountShelf): Promise<void> {
  await query.query(
    `INSERT INTO reader_shelf (
       user_id, preferences, custom_topics, bookmarks, layout, previous_urls, imported_local, updated_at
     ) VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5, $6::jsonb, $7, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       preferences = EXCLUDED.preferences,
       custom_topics = EXCLUDED.custom_topics,
       bookmarks = EXCLUDED.bookmarks,
       layout = EXCLUDED.layout,
       previous_urls = EXCLUDED.previous_urls,
       imported_local = EXCLUDED.imported_local,
       updated_at = NOW()`,
    [
      userId,
      JSON.stringify(shelf.preferences),
      JSON.stringify(shelf.customTopics),
      JSON.stringify(shelf.bookmarks),
      shelf.layout,
      JSON.stringify(shelf.previousUrls),
      shelf.importedLocal,
    ],
  );
}
