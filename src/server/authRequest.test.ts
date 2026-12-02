import { describe, expect, it } from 'vitest';
import { authNodePath, authRequestUrl } from './authRequest';

describe('authRequestUrl', () => {
  it('turns a Vercel path into the live sign-in address', () => {
    const headers = new Headers({
      host: 'compilednews.vercel.app',
      'x-forwarded-proto': 'https',
    });
    expect(authRequestUrl('/api/auth/sign-in/email?...all=sign-in/email', headers)).toBe(
      'https://compilednews.vercel.app/api/auth/sign-in/email',
    );
  });

  it('keeps a local absolute URL', () => {
    const headers = new Headers({ host: '127.0.0.1:5173' });
    expect(authRequestUrl('http://127.0.0.1:5173/api/auth/get-session', headers)).toBe(
      'http://127.0.0.1:5173/api/auth/get-session',
    );
  });

  it('reads the host from a Node header object', () => {
    expect(authRequestUrl('/api/auth/get-session', {
      host: 'dailynewsdigest.vercel.app',
      'x-forwarded-proto': 'https',
    })).toBe('https://dailynewsdigest.vercel.app/api/auth/get-session');
  });

  it('restores the browser path for the Node function', () => {
    expect(authNodePath('/api/auth/[...all]?path=sign-in/email')).toBe('/api/auth/sign-in/email');
  });

  it('restores the path when a rewrite leaves only the routing parameter', () => {
    const headers = new Headers({
      'x-forwarded-host': 'compilednews.vercel.app',
      'x-forwarded-proto': 'https',
    });
    expect(authRequestUrl('/api/auth/[...all]?path=sign-up/email', headers)).toBe(
      'https://compilednews.vercel.app/api/auth/sign-up/email',
    );
  });
});
