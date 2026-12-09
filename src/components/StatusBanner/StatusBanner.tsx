import type { Digest } from '../../domain/index';
import { isProviderLimitMessage } from '../../utils/userFacingError';
import { Spinner } from '../Spinner/Spinner';

interface StatusBannerProps {
  status: Digest['status'];
  error: string | null;
}

/**
 * Adds a retry sentence only when the message does not already ask for one.
 *
 * @param error - Banner copy from the digest flow.
 * @param isLimit - True when the copy is a quota message.
 * @returns The sentence shown under the heading.
 */
function withRetry(error: string | null, isLimit: boolean): string {
  const message = error || 'An unknown error occurred.';
  if (isLimit || /please try again/i.test(message)) {
    return message;
  }
  return `${message} Please try again.`;
}

/**
 * Displays current generation status or error messages to the user.
 */
export function StatusBanner({ status, error }: StatusBannerProps) {
  if (status === 'idle' || status === 'ready') {
    return null;
  }

  if (status === 'error') {
    const isLimit = error ? isProviderLimitMessage(error) : false;
    return (
      <div className="my-4 p-4 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
        <p className="font-semibold">{isLimit ? 'Request limit reached' : 'Generation Failed'}</p>
        <p>{withRetry(error, isLimit)}</p>
      </div>
    );
  }

  const message =
    status === 'fetching'
      ? 'Fetching headlines across your topics...'
      : 'Gemini is reading and ranking your articles...';

  return (
    <div className="my-4 flex items-center gap-3 p-4 rounded-lg bg-amber-50 border border-amber-200 text-status-ink text-sm">
      <Spinner />
      <p className="font-medium">{message}</p>
    </div>
  );
}
