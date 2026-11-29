/** Shown when the news provider rejects a request because the quota is spent. */
export const NEWS_LIMIT_MESSAGE = 'News rate limit exceeded. Please try again later.';

/** Shown when Gemini rejects a request because the quota is spent. */
export const AI_LIMIT_MESSAGE = 'The AI service has reached its request limit. Please try again later.';

/** Shown when a news page exists but has no stories left. */
export const EMPTY_PAGE_MESSAGE = 'No more stories for this page.';

const LIMIT_PATTERN = /rate limit|request limit|too many requests|quota|resource[_\s-]?exhausted|limit:\s*0|daily limit/i;

/**
 * Detects provider copy that means a quota or rate limit was hit.
 *
 * @param message - Error text from Currents, Gemini, or our own adapters.
 * @returns True when the text describes a limit rather than a generic failure.
 */
export function isProviderLimitMessage(message: string): boolean {
  return LIMIT_PATTERN.test(message);
}

/**
 * Maps an unknown failure to a sentence that is safe to show in the banner.
 * Limit and parse failures keep a fixed sentence. Other Error messages pass through.
 *
 * @param err - The thrown value from a digest load.
 * @returns Copy for the status banner.
 */
export function toUserFacingMessage(err: unknown): string {
  if (!(err instanceof Error)) {
    return 'An unexpected error occurred while generating your digest.';
  }

  if (err.name === 'RateLimitError' || err.name === 'GeminiLimitError') {
    return err.message;
  }

  if (err.name === 'GeminiParseError') {
    return 'The AI produced a summary we couldn\'t read. Please try again.';
  }

  if (isProviderLimitMessage(err.message)) {
    return /gemini|ai service/i.test(err.message) ? AI_LIMIT_MESSAGE : NEWS_LIMIT_MESSAGE;
  }

  return err.message;
}
