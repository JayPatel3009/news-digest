import { describe, expect, it } from 'vitest';
import { authRateRule } from './authGate';

describe('authGate', () => {
  it('limits password sign-in, sign-up, password changes, and deletion', () => {
    expect(authRateRule('/api/auth/sign-in/email', 'POST')?.bucket).toBe('auth:sign-in');
    expect(authRateRule('/api/auth/sign-up/email', 'POST')?.limit).toBe(5);
    expect(authRateRule('/api/auth/change-password', 'POST')?.limit).toBe(5);
    expect(authRateRule('/api/auth/delete-user', 'POST')?.bucket).toBe('auth:delete');
    expect(authRateRule('/api/auth/get-session', 'GET')).toBeNull();
    expect(authRateRule('/api/auth/sign-in/email', 'GET')).toBeNull();
    expect(authRateRule('/api/auth/change-password', 'GET')).toBeNull();
  });
});
