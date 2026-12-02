import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router';
import { Spinner } from '../Spinner/Spinner';

type ButtonVariant = 'primary' | 'quiet';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Filled action, or the outlined action used for sign out and paging. */
  variant?: ButtonVariant;
  /** Disables the control and shows the spinner beside the label. */
  busy?: boolean;
  /** Renders a route link that uses the same shape and color as the button. */
  to?: string;
  children: ReactNode;
}

const buttonClass = {
  base: 'inline-flex items-center justify-center gap-2 rounded-full font-bold uppercase tracking-[0.2em] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
  primary: 'bg-gray-900 px-5 py-2.5 text-[11px] text-white hover:bg-amber-600',
  quiet: 'border border-gray-900 bg-white px-4 py-2 text-[10px] text-gray-900 hover:text-amber-600',
} as const;

/**
 * Shared action control for sign-in, sign-out, and briefing actions.
 */
export function Button({
  variant = 'primary',
  busy = false,
  to,
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  const classes = `${buttonClass.base} ${buttonClass[variant]} ${className}`.trim();

  if (to) {
    return (
      <Link to={to} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      {busy && <Spinner />}
      {children}
    </button>
  );
}
