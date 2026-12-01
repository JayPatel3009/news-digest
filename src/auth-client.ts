import { createAuthClient } from 'better-auth/react';

/**
 * Same-origin auth client. Requests stay on this app, so the content security policy does not change.
 */
export const authClient = createAuthClient();
