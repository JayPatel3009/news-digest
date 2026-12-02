import { describe, expect, it } from 'vitest';
import { handleShelfHttp, memoryShelfStore } from './shelfApi';
import { ACCOUNT_REQUIRED_MESSAGE } from '../utils/userFacingError';

describe('shelfApi', () => {
  it('refuses a shelf when nobody is signed in', async () => {
    const result = await handleShelfHttp('GET', '', undefined, memoryShelfStore());
    expect(result.status).toBe(401);
    expect(result.body).toEqual({ message: ACCOUNT_REQUIRED_MESSAGE });
  });

  it('keeps one account shelf away from another account', async () => {
    const store = memoryShelfStore();
    const saved = await handleShelfHttp('PUT', 'user-a', {
      bookmarks: [{
        id: 'story',
        title: 'Saved',
        description: null,
        url: 'https://example.com/saved',
        sourceName: 'Example',
        publishedAt: '2026-05-10T00:00:00.000Z',
        topicId: 'tech',
      }],
      layout: 'newsprint',
    }, store);
    expect(saved.status).toBe(200);

    const other = await handleShelfHttp('GET', 'user-b', undefined, store);
    expect(other.status).toBe(200);
    expect(other.body).toMatchObject({ bookmarks: [], layout: 'classic' });

    const own = await handleShelfHttp('GET', 'user-a', undefined, store);
    expect(own.body).toMatchObject({
      layout: 'newsprint',
      bookmarks: [expect.objectContaining({ id: 'story' })],
    });
  });

  it('copies this browser once and then keeps the account copy', async () => {
    const store = memoryShelfStore();
    const imported = await handleShelfHttp('POST', 'user-a', {
      bookmarks: [{
        id: 'from-browser',
        title: 'Browser',
        description: null,
        url: 'https://example.com/browser',
        sourceName: 'Example',
        publishedAt: '2026-05-10T00:00:00.000Z',
        topicId: 'ai',
      }],
    }, store);
    expect(imported.status).toBe(200);
    expect(imported.body).toMatchObject({ importedLocal: true });

    const second = await handleShelfHttp('POST', 'user-a', {
      bookmarks: [{
        id: 'other-browser',
        title: 'Other',
        description: null,
        url: 'https://example.com/other',
        sourceName: 'Example',
        publishedAt: '2026-05-10T00:00:00.000Z',
        topicId: 'ai',
      }],
    }, store);
    expect(second.body).toMatchObject({
      bookmarks: [expect.objectContaining({ id: 'from-browser' })],
    });
  });
});
