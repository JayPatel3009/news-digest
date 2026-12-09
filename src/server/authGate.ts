import { AUTH_PASSWORD_RATE_LIMIT, AUTH_SIGNIN_RATE_LIMIT, AUTH_SIGNUP_RATE_LIMIT } from './requestLimits';

/**
 * A sign-in or sign-up call that should be counted against the client limit.
 */
export interface AuthRateRule {
  /** Bucket name, without the client address. */
  bucket: string;
  /** Attempts allowed in the current minute. */
  limit: number;
}

/**
 * Picks a rate-limit rule for account creation, sign-in, password changes, and deletion.
 * Other auth paths, including session reads, are not limited here.
 *
 * @param pathname - Request path, such as `/api/auth/sign-in/email`.
 * @param method - HTTP method.
 * @returns The rule, or null when this request is not a password attempt.
 */
export function authRateRule(pathname: string, method: string): AuthRateRule | null {
  if (method !== 'POST') {
    return null;
  }
  if (pathname.endsWith('/sign-up/email')) {
    return { bucket: 'auth:sign-up', limit: AUTH_SIGNUP_RATE_LIMIT };
  }
  if (pathname.endsWith('/sign-in/email')) {
    return { bucket: 'auth:sign-in', limit: AUTH_SIGNIN_RATE_LIMIT };
  }
  if (pathname.endsWith('/change-password')) {
    return { bucket: 'auth:password', limit: AUTH_PASSWORD_RATE_LIMIT };
  }
  if (pathname.endsWith('/delete-user')) {
    return { bucket: 'auth:delete', limit: AUTH_PASSWORD_RATE_LIMIT };
  }
  return null;
}
