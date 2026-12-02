import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

/**
 * Applies Better Auth tables and the reader shelf.
 * Requires DATABASE_URL. Does not print the connection string.
 */
await build({
  entryPoints: ['scripts/migrate-auth-entry.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: 'node_modules/.tmp/migrate-auth.mjs',
  external: [
    'better-auth',
    '@better-auth/core',
    '@better-auth/kysely-adapter',
    '@better-auth/utils',
    '@neondatabase/serverless',
    'ws',
  ],
  logLevel: 'silent',
});

await import(pathToFileURL(`${process.cwd()}/node_modules/.tmp/migrate-auth.mjs`).href);
