interface SpinnerProps {
  /** Screen-reader label when this spinner is the only status on the page. */
  label?: string;
}

/**
 * Amber loading mark used while an account action or the briefing is in progress.
 */
export function Spinner({ label }: SpinnerProps) {
  return (
    <span
      data-spinner=""
      className="inline-block h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-amber-600 border-t-transparent"
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
