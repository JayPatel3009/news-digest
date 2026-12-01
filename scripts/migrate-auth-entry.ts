import { neon } from '@neondatabase/serverless';
import { getMigrations } from '../node_modules/better-auth/dist/db/get-migration.mjs';
import { authOptionsForMigration } from '../server/auth.ts';

const options = authOptionsForMigration();
if (!options || !process.env.DATABASE_URL) {
  console.error('Database is not configured. Set DATABASE_URL and run this again.');
  process.exit(1);
}

const plan = await getMigrations(options);
await plan.runMigrations();

const sql = neon(process.env.DATABASE_URL);
await sql.query(
  `CREATE TABLE IF NOT EXISTS reader_shelf (
     user_id TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
     preferences JSONB NOT NULL,
     custom_topics JSONB NOT NULL,
     bookmarks JSONB NOT NULL,
     layout TEXT NOT NULL,
     previous_urls JSONB NOT NULL,
     imported_local BOOLEAN NOT NULL DEFAULT FALSE,
     updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  [],
);

console.log('Account tables are ready.');
