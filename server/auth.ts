import { Pool, neonConfig } from '@neondatabase/serverless';
import { betterAuth } from 'better-auth';
import ws from 'ws';

neonConfig.webSocketConstructor = ws;

const PRODUCTION_ORIGIN = 'https://compilednews.vercel.app';

let pool: Pool | null = null;
let authInstance: ReturnType<typeof betterAuth> | null = null;

function authConfig(database: Pool): Parameters<typeof betterAuth>[0] {
  return {
    appName: 'The Daily Digest',
    baseURL: {
      allowedHosts: ['localhost', '127.0.0.1', 'compilednews.vercel.app', '*.vercel.app'],
      fallback: PRODUCTION_ORIGIN,
      protocol: 'auto',
    },
    secret: process.env.BETTER_AUTH_SECRET,
    database,
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      autoSignIn: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    user: {
      deleteUser: {
        enabled: true,
      },
    },
    session: {
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    trustedOrigins: [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      PRODUCTION_ORIGIN,
      'https://*.vercel.app',
    ],
    rateLimit: {
      enabled: true,
      storage: 'database',
      window: 60,
      max: 30,
      customRules: {
        '/sign-in/email': { window: 60, max: 10 },
        '/sign-up/email': { window: 60, max: 5 },
        '/change-password': { window: 60, max: 5 },
        '/delete-user': { window: 60, max: 5 },
      },
    },
    advanced: {
      trustedProxyHeaders: true,
    },
  };
}

/**
 * Shared Neon pool for Better Auth. One connection per function instance.
 *
 * @returns The pool, or null when the database URL is not configured.
 */
export function getPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    return null;
  }
  if (!pool) {
    pool = new Pool({ connectionString, max: 1 });
  }
  return pool;
}

/**
 * Better Auth instance for email and password sessions.
 * The database URL stays on the server.
 *
 * @returns The auth API, or null when the database is not configured.
 */
export function getAuth(): ReturnType<typeof betterAuth> | null {
  const database = getPool();
  if (!database) {
    return null;
  }
  if (!authInstance) {
    authInstance = betterAuth(authConfig(database));
  }
  return authInstance;
}

/**
 * Options object for the migration script. Matches {@link getAuth}.
 *
 * @returns Better Auth options, or null when the database URL is missing.
 */
export function authOptionsForMigration(): Parameters<typeof betterAuth>[0] | null {
  const database = getPool();
  if (!database) {
    return null;
  }
  return authConfig(database);
}
