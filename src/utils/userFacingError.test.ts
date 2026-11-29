import { describe, expect, it } from 'vitest';
import {
  AI_LIMIT_MESSAGE,
  NEWS_LIMIT_MESSAGE,
  NEWS_UNAVAILABLE_MESSAGE,
  UNEXPECTED_MESSAGE,
  isProviderLimitMessage,
  toUserFacingMessage,
} from './userFacingError';

describe('userFacingError', () => {
  it('recognises quota and rate-limit wording', () => {
    expect(isProviderLimitMessage('News rate limit exceeded. Please try again later.')).toBe(true);
    expect(isProviderLimitMessage('Quota exceeded for this project, limit: 0')).toBe(true);
    expect(isProviderLimitMessage('RESOURCE_EXHAUSTED')).toBe(true);
    expect(isProviderLimitMessage('Server crashed')).toBe(false);
  });

  it('keeps adapter limit messages and hides raw quota payloads', () => {
    const newsError = new Error('raw quota payload limit: 0');
    newsError.name = 'RateLimitError';
    newsError.message = NEWS_LIMIT_MESSAGE;

    const geminiError = new Error(AI_LIMIT_MESSAGE);
    geminiError.name = 'GeminiLimitError';

    expect(toUserFacingMessage(newsError)).toBe(NEWS_LIMIT_MESSAGE);
    expect(toUserFacingMessage(geminiError)).toBe(AI_LIMIT_MESSAGE);
    expect(toUserFacingMessage(new Error('RESOURCE_EXHAUSTED: quota'))).toBe(NEWS_LIMIT_MESSAGE);
  });

  it('hides unexpected error text and keeps fixed sentences', () => {
    expect(toUserFacingMessage(new Error('News request failed: missing key sk-live'))).toBe(UNEXPECTED_MESSAGE);
    expect(toUserFacingMessage(new Error(NEWS_UNAVAILABLE_MESSAGE))).toBe(NEWS_UNAVAILABLE_MESSAGE);
    expect(toUserFacingMessage('nope')).toBe(UNEXPECTED_MESSAGE);
  });
});
