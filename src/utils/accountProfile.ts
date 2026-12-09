/** Longest display name the account form accepts. */
export const MAX_DISPLAY_NAME = 80;

/** Shortest password the account form will send. */
export const MIN_PASSWORD_LENGTH = 8;

/** Longest password the account form will send. */
export const MAX_PASSWORD_LENGTH = 128;

/**
 * Trims a display name and rejects blanks and oversized values.
 *
 * @param name - Text from the name field.
 * @returns The name to store, or null when it should be ignored.
 */
export function cleanDisplayName(name: string): string | null {
  const trimmed = [...name.trim()].filter((char) => char.charCodeAt(0) >= 32).join('');
  if (!trimmed || trimmed.length > MAX_DISPLAY_NAME) {
    return null;
  }
  return trimmed;
}

/**
 * Checks a password before it is sent to the account service.
 *
 * @param password - Text from a password field.
 * @returns A sentence to show, or null when the length is allowed.
 */
export function passwordLengthMessage(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return 'Use at least 8 characters.';
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return 'That password is too long.';
  }
  return null;
}
