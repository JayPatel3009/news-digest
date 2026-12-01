/** Shown when the news provider rejects a request because the quota is spent. */
export const NEWS_LIMIT_MESSAGE = 'News rate limit exceeded. Please try again later.';

/** Shown when Gemini rejects a request because the quota is spent. */
export const AI_LIMIT_MESSAGE = 'The AI service has reached its request limit. Please try again later.';

/** Shown when a news page exists but has no stories left. */
export const EMPTY_PAGE_MESSAGE = 'No more stories for this page.';

/** Shown when Currents fails for a reason other than quota. */
export const NEWS_UNAVAILABLE_MESSAGE = 'The news service is unavailable. Please try again.';

/** Shown when Gemini fails for a reason other than quota. */
export const AI_UNAVAILABLE_MESSAGE = 'The AI service is unavailable. Please try again.';

/** Shown when Gemini is temporarily overloaded. */
export const AI_BUSY_MESSAGE = 'Gemini is currently busy. Please try again in a few seconds.';

/** Shown when the request itself is not valid. */
export const INVALID_REQUEST_MESSAGE = 'That request could not be processed.';

/** Shown when the server is missing its API keys. The response does not name the keys. */
export const NOT_CONFIGURED_MESSAGE = 'The briefing service is not configured.';

/** Shown when saving to an account needs a session. */
export const ACCOUNT_REQUIRED_MESSAGE = 'Sign in to keep this briefing on your account.';

/** Shown when the account service cannot be reached. The response does not name a missing setting. */
export const ACCOUNT_UNAVAILABLE_MESSAGE = 'Accounts are not available right now.';

/** Shown when sign-in or sign-up is attempted too often. */
export const ACCOUNT_RATE_LIMIT_MESSAGE = 'Too many account attempts. Please try again in a minute.';

/** Shown for any other failure, so provider text never reaches the page. */
export const UNEXPECTED_MESSAGE = 'Something went wrong while compiling your briefing. Please try again.';

const SAFE_MESSAGES = new Set<string>([
  NEWS_LIMIT_MESSAGE,
  AI_LIMIT_MESSAGE,
  EMPTY_PAGE_MESSAGE,
  NEWS_UNAVAILABLE_MESSAGE,
  AI_UNAVAILABLE_MESSAGE,
  AI_BUSY_MESSAGE,
  INVALID_REQUEST_MESSAGE,
  NOT_CONFIGURED_MESSAGE,
  ACCOUNT_REQUIRED_MESSAGE,
  ACCOUNT_UNAVAILABLE_MESSAGE,
  ACCOUNT_RATE_LIMIT_MESSAGE,
  UNEXPECTED_MESSAGE,
]);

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
 * Only fixed sentences are returned. Provider and parser text stays on the server.
 *
 * @param err - The thrown value from a digest load.
 * @returns Copy for the status banner.
 */
export function toUserFacingMessage(err: unknown): string {
  if (!(err instanceof Error)) {
    return UNEXPECTED_MESSAGE;
  }

  if (err.name === 'GeminiParseError') {
    return 'The AI produced a summary we couldn\'t read. Please try again.';
  }

  if (SAFE_MESSAGES.has(err.message)) {
    return err.message;
  }

  if (err.name === 'RateLimitError') {
    return NEWS_LIMIT_MESSAGE;
  }

  if (err.name === 'GeminiLimitError') {
    return AI_LIMIT_MESSAGE;
  }

  if (isProviderLimitMessage(err.message)) {
    return /gemini|ai service/i.test(err.message) ? AI_LIMIT_MESSAGE : NEWS_LIMIT_MESSAGE;
  }

  return UNEXPECTED_MESSAGE;
}
